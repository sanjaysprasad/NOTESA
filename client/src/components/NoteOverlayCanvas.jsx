import React, { useEffect, useRef } from 'react';

/**
 * Transparent Apple Pencil / Stylus ink overlay drawn directly over the formatted note preview.
 * Stores points in normalized [0..1] coordinates relative to the note document container
 * so annotations stay aligned across iPad, Mac, and PDF export.
 */
export default function NoteOverlayCanvas({
  containerRef,
  active,
  tool,
  color,
  strokeWidth,
  pencilOnly,
  strokes = [],
  onChangeStrokes,
  onExportDataUrl,
}) {
  const canvasRef = useRef(null);
  const drawingRef = useRef(false);
  const currentStrokeRef = useRef(null);

  function drawStroke(ctx, stroke, w, h) {
    if (!stroke || !stroke.points || stroke.points.length === 0) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (stroke.tool === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.strokeStyle = 'rgba(0,0,0,1)';
      ctx.globalAlpha = 1;
    } else if (stroke.tool === 'highlighter') {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = stroke.color;
      ctx.globalAlpha = 0.3;
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = stroke.color;
      ctx.globalAlpha = 1;
    }

    const pts = stroke.points;
    if (pts.length === 1) {
      ctx.fillStyle = ctx.strokeStyle;
      ctx.beginPath();
      ctx.arc(pts[0].x * w, pts[0].y * h, Math.max(1, stroke.width * 0.5), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1];
      const curr = pts[i];
      const pressureFactor = stroke.tool === 'pen' ? 0.55 + (curr.p || 0.5) * 0.9 : 1;
      const mult = stroke.tool === 'highlighter' ? 5 : stroke.tool === 'eraser' ? 6 : 1;
      ctx.lineWidth = Math.max(0.8, stroke.width * mult * pressureFactor);
      ctx.beginPath();
      ctx.moveTo(prev.x * w, prev.y * h);
      ctx.lineTo(curr.x * w, curr.y * h);
      ctx.stroke();
    }
    ctx.restore();
  }

  function redrawAll(nextStrokes = strokes) {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const w = Math.max(320, container.clientWidth);
    const h = Math.max(400, container.scrollHeight);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }

    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, w, h);
    for (const s of nextStrokes) {
      drawStroke(ctx, s, w, h);
    }
  }

  useEffect(() => {
    redrawAll(strokes);
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;
    const obs = new ResizeObserver(() => redrawAll(strokes));
    obs.observe(container);
    return () => obs.disconnect();
  }, [strokes]);

  function getNormPoint(e) {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
      p: e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 0.5,
    };
  }

  function handlePointerDown(e) {
    if (!active) return;
    if (pencilOnly && e.pointerType !== 'pen') return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    currentStrokeRef.current = {
      tool,
      color,
      width: strokeWidth,
      points: [getNormPoint(e)],
    };
  }

  function handlePointerMove(e) {
    if (!active || !drawingRef.current || !currentStrokeRef.current) return;
    if (pencilOnly && e.pointerType !== 'pen') return;
    e.preventDefault();
    const pt = getNormPoint(e);
    currentStrokeRef.current.points.push(pt);

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const pts = currentStrokeRef.current.points;
    if (pts.length >= 2) {
      drawStroke(
        ctx,
        { ...currentStrokeRef.current, points: pts.slice(-2) },
        canvas.width,
        canvas.height
      );
    }
  }

  function handlePointerUp(e) {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const finished = currentStrokeRef.current;
    currentStrokeRef.current = null;
    if (finished && finished.points.length > 0) {
      const next = [...strokes, finished];
      redrawAll(next);
      const dataUrl = canvasRef.current ? canvasRef.current.toDataURL('image/png') : '';
      onChangeStrokes(next, dataUrl);
      if (onExportDataUrl) onExportDataUrl(dataUrl);
    }
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  }

  return (
    <canvas
      ref={canvasRef}
      className={`note-overlay-canvas ${active ? 'annotating' : ''}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    />
  );
}
