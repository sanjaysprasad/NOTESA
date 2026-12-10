import React, { useEffect, useRef, useState } from 'react';
import { PenTool, Highlighter, Eraser, Undo2, Trash2, Check, X, Sparkles } from 'lucide-react';

const INK_COLORS = [
  { name: 'Ink Black', value: '#0f172a' },
  { name: 'Royal Blue', value: '#2563eb' },
  { name: 'Indigo', value: '#4f46e5' },
  { name: 'Crimson', value: '#dc2626' },
  { name: 'Emerald', value: '#059669' },
];

export default function PencilCanvas({
  initialSketch,
  onSaveSketch,
  onCancel,
}) {
  const canvasRef = useRef(null);
  const [tool, setTool] = useState('pen'); // 'pen' | 'highlighter' | 'eraser'
  const [color, setColor] = useState('#0f172a');
  const [strokeWidth, setStrokeWidth] = useState(2.5);
  const [paperStyle, setPaperStyle] = useState(initialSketch?.paperStyle || 'ruled'); // 'ruled' | 'grid' | 'blank'
  const [pencilOnly, setPencilOnly] = useState(false);
  const [sketchTitle, setSketchTitle] = useState(initialSketch?.title || 'Handwritten Page');
  const [strokes, setStrokes] = useState(initialSketch?.strokes || []);

  const drawingRef = useRef(false);
  const currentStrokeRef = useRef(null);

  // Redraw paper pattern + all strokes whenever strokes or paperStyle change
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;

    // White paper base
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);

    // Paper ruling
    if (paperStyle === 'ruled') {
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      for (let y = 36; y < h; y += 32) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      ctx.strokeStyle = '#fecaca';
      ctx.beginPath();
      ctx.moveTo(64, 0);
      ctx.lineTo(64, h);
      ctx.stroke();
    } else if (paperStyle === 'grid') {
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      for (let x = 28; x < w; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 28; y < h; y += 28) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
    }

    // Draw saved strokes
    for (const s of strokes) {
      drawStroke(ctx, s);
    }
  }, [strokes, paperStyle]);

  function drawStroke(ctx, stroke) {
    if (!stroke || stroke.points.length === 0) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (stroke.tool === 'eraser') {
      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = 1;
    } else if (stroke.tool === 'highlighter') {
      ctx.strokeStyle = stroke.color;
      ctx.globalAlpha = 0.28;
    } else {
      ctx.strokeStyle = stroke.color;
      ctx.globalAlpha = 1;
    }

    const pts = stroke.points;
    if (pts.length === 1) {
      ctx.fillStyle = ctx.strokeStyle;
      ctx.beginPath();
      ctx.arc(pts[0].x, pts[0].y, Math.max(1, stroke.width * 0.5), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1];
      const curr = pts[i];
      const pressureFactor = stroke.tool === 'pen' ? 0.55 + (curr.p || 0.5) * 0.9 : 1;
      const mult = stroke.tool === 'highlighter' ? 4.5 : stroke.tool === 'eraser' ? 5 : 1;
      ctx.lineWidth = Math.max(0.8, stroke.width * mult * pressureFactor);
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(curr.x, curr.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function getCanvasCoords(e) {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
      p: e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 0.5,
    };
  }

  function handlePointerDown(e) {
    if (pencilOnly && e.pointerType !== 'pen') return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const pt = getCanvasCoords(e);
    currentStrokeRef.current = {
      tool,
      color,
      width: strokeWidth,
      points: [pt],
    };
  }

  function handlePointerMove(e) {
    if (!drawingRef.current || !currentStrokeRef.current) return;
    if (pencilOnly && e.pointerType !== 'pen') return;
    e.preventDefault();
    const pt = getCanvasCoords(e);
    currentStrokeRef.current.points.push(pt);

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const pts = currentStrokeRef.current.points;
    if (pts.length >= 2) {
      drawStroke(ctx, {
        ...currentStrokeRef.current,
        points: pts.slice(-2),
      });
    }
  }

  function handlePointerUp(e) {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const finished = currentStrokeRef.current;
    currentStrokeRef.current = null;
    if (finished && finished.points.length > 0) {
      setStrokes((prev) => [...prev, finished]);
    }
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  }

  function handleSave() {
    const canvas = canvasRef.current;
    const dataUrl = canvas.toDataURL('image/png');
    onSaveSketch({
      id: initialSketch?.id || `sketch_${Date.now()}`,
      title: sketchTitle.trim() || 'Handwritten Page',
      paperStyle,
      strokes,
      dataUrl,
      updatedAt: new Date().toISOString(),
    });
  }

  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div className="pencil-modal" onClick={(e) => e.stopPropagation()}>
        <div className="pencil-header">
          <div className="pencil-title-wrap">
            <PenTool size={18} />
            <input
              type="text"
              className="pencil-title-input"
              value={sketchTitle}
              onChange={(e) => setSketchTitle(e.target.value)}
              placeholder="Sketch / Handwritten Note Title"
            />
          </div>
          <div className="pencil-header-actions">
            <button type="button" className="btn-secondary" onClick={onCancel}>
              <X size={15} /> Cancel
            </button>
            <button type="button" className="btn-primary" onClick={handleSave}>
              <Check size={15} /> Save to Note
            </button>
          </div>
        </div>

        <div className="pencil-toolbar">
          <div className="segmented-control">
            <button type="button" className={tool === 'pen' ? 'active' : ''} onClick={() => setTool('pen')}>
              <PenTool size={14} /> Pen
            </button>
            <button type="button" className={tool === 'highlighter' ? 'active' : ''} onClick={() => setTool('highlighter')}>
              <Highlighter size={14} /> Highlight
            </button>
            <button type="button" className={tool === 'eraser' ? 'active' : ''} onClick={() => setTool('eraser')}>
              <Eraser size={14} /> Eraser
            </button>
          </div>

          <div className="color-dots">
            {INK_COLORS.map((c) => (
              <button
                key={c.value}
                type="button"
                className={`color-dot ${color === c.value ? 'active' : ''}`}
                style={{ background: c.value }}
                title={c.name}
                onClick={() => {
                  setColor(c.value);
                  if (tool === 'eraser') setTool('pen');
                }}
              />
            ))}
          </div>

          <label className="pencil-control">
            <span>Size</span>
            <input
              type="range"
              min="1"
              max="8"
              step="0.5"
              value={strokeWidth}
              onChange={(e) => setStrokeWidth(Number(e.target.value))}
            />
          </label>

          <select
            className="pencil-select"
            value={paperStyle}
            onChange={(e) => setPaperStyle(e.target.value)}
            aria-label="Paper style"
          >
            <option value="ruled">Ruled Paper</option>
            <option value="grid">Grid Paper</option>
            <option value="blank">Blank White</option>
          </select>

          <label className="pencil-toggle" title="Ignore finger touches on iPad so only Apple Pencil draws">
            <input
              type="checkbox"
              checked={pencilOnly}
              onChange={(e) => setPencilOnly(e.target.checked)}
            />
            <span><Sparkles size={13} /> Apple Pencil Only</span>
          </label>

          <button
            type="button"
            className="btn-chip"
            onClick={() => setStrokes((prev) => prev.slice(0, -1))}
            disabled={strokes.length === 0}
          >
            <Undo2 size={14} /> Undo
          </button>
          <button
            type="button"
            className="btn-chip"
            onClick={() => setStrokes([])}
            disabled={strokes.length === 0}
          >
            <Trash2 size={14} /> Clear
          </button>
        </div>

        <div className="pencil-canvas-stage">
          <canvas
            ref={canvasRef}
            width={1100}
            height={700}
            className="pencil-canvas"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
          />
        </div>
      </div>
    </div>
  );
}
