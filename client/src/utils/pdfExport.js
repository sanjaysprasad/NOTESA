import { renderMarkdownWithMath } from './markdownRenderer.js';

/**
 * Opens a print-ready academic document with NOTESA branding, KaTeX math styles,
 * direct-on-note Apple Pencil ink overlay, attached handwritten pages (sketches),
 * and an optional ruled sheet for Apple Pencil markup on iPad.
 */
export function downloadNoteAsPDF({
  title,
  subject,
  formattedMarkdown,
  sketches = [],
  overlayAnnotation = { strokes: [], dataUrl: '' },
  updatedAt,
  includePencilSheet = false,
}) {
  const renderedHtml = renderMarkdownWithMath(formattedMarkdown || '');
  const katexStyles = Array.from(document.styleSheets)
    .map((sheet) => {
      try {
        return Array.from(sheet.cssRules || [])
          .map((rule) => rule.cssText)
          .join('\n');
      } catch {
        return sheet.href ? `@import url("${sheet.href}");` : '';
      }
    })
    .join('\n');

  const safeTitle = String(title || 'Lecture Note').replace(/[<>]/g, '');
  const safeSubject = String(subject || 'General').replace(/[<>]/g, '');
  const dateStr = updatedAt
    ? new Date(updatedAt).toLocaleDateString(undefined, { dateStyle: 'long' })
    : new Date().toLocaleDateString(undefined, { dateStyle: 'long' });

  const overlayImgHtml = overlayAnnotation?.dataUrl
    ? `<img class="note-overlay-ink" src="${overlayAnnotation.dataUrl}" alt="Handwritten ink annotations" />`
    : '';

  const sketchesHtml = Array.isArray(sketches) && sketches.length > 0
    ? `<section class="sketches-section">
        <h2>Handwritten Pages &amp; Diagrams</h2>
        ${sketches
          .map(
            (sk) => `<div class="sketch-card">
              <p class="sketch-label">${String(sk.title || 'Handwritten Page').replace(/[<>]/g, '')}</p>
              <img src="${sk.dataUrl}" alt="${String(sk.title || 'Handwritten Sketch').replace(/"/g, '')}" />
            </div>`
          )
          .join('')}
      </section>`
    : '';

  const pencilSheetHtml = includePencilSheet
    ? `<section class="pencil-worksheet">
        <h2>Handwritten Margin / Apple Pencil Notes</h2>
        <div class="ruled-lines">
          ${Array.from({ length: 18 }).map(() => '<div class="ruled-line"></div>').join('')}
        </div>
      </section>`
    : '';

  const printWin = window.open('', '_blank', 'width=900,height=1050');
  if (!printWin) {
    window.print();
    return;
  }

  printWin.document.open();
  printWin.document.write(`<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>${safeTitle} — NOTESA PDF</title>
    <style>
      ${katexStyles}
      @page {
        size: auto;
        margin: 18mm 16mm;
      }
      body {
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Helvetica, Arial, sans-serif;
        color: #0f172a;
        background: #ffffff;
        line-height: 1.65;
        font-size: 11.5pt;
        max-width: 780px;
        margin: 0 auto;
        padding: 24px;
      }
      .pdf-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        border-bottom: 2px solid #e2e8f0;
        padding-bottom: 10px;
        margin-bottom: 18px;
        font-size: 9.5pt;
        color: #475569;
      }
      .pdf-brand {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        font-weight: 800;
        letter-spacing: 0.04em;
        color: #1e1b4b;
      }
      .pdf-badge {
        background: #eef2ff;
        color: #3730a3;
        padding: 3px 10px;
        border-radius: 999px;
        font-weight: 600;
      }
      .note-article-stage {
        position: relative;
      }
      .note-overlay-ink {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        pointer-events: none;
        object-fit: fill;
      }
      h1 { font-size: 20pt; margin: 0 0 8px 0; color: #0f172a; }
      h2 { font-size: 13.5pt; margin-top: 20px; margin-bottom: 8px; color: #1e293b; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; }
      h3 { font-size: 11.5pt; margin-top: 14px; }
      ul, ol { padding-left: 20px; }
      li { margin: 5px 0; }
      code {
        background: #f1f5f9;
        padding: 2px 6px;
        border-radius: 4px;
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        font-size: 10.5pt;
      }
      .math-display {
        background: #f8fafc;
        border-left: 3px solid #4f46e5;
        padding: 10px 14px;
        margin: 10px 0;
        border-radius: 6px;
        overflow-x: auto;
      }
      .sketches-section {
        page-break-before: always;
      }
      .sketch-card {
        border: 1px solid #cbd5e1;
        border-radius: 8px;
        padding: 10px;
        margin: 12px 0;
        page-break-inside: avoid;
      }
      .sketch-label {
        margin: 0 0 6px;
        font-size: 9.5pt;
        font-weight: 600;
        color: #475569;
      }
      .sketch-card img {
        width: 100%;
        height: auto;
        display: block;
      }
      .pencil-worksheet {
        page-break-before: always;
      }
      .ruled-lines {
        margin-top: 12px;
      }
      .ruled-line {
        height: 28pt;
        border-bottom: 1px solid #cbd5e1;
      }
      @media print {
        body { padding: 0; }
      }
    </style>
  </head>
  <body>
    <div class="pdf-header">
      <div class="pdf-brand">
        <span class="pdf-badge">${safeSubject}</span>
        <span>NOTESA</span>
      </div>
      <span>${dateStr}</span>
    </div>
    <div class="note-article-stage">
      <article>${renderedHtml}</article>
      ${overlayImgHtml}
    </div>
    ${sketchesHtml}
    ${pencilSheetHtml}
    <script>
      window.addEventListener('load', () => {
        setTimeout(() => { window.focus(); window.print(); }, 250);
      });
    </script>
  </body>
</html>`);
  printWin.document.close();
}
