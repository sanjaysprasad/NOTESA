import { renderMarkdownWithMath } from './markdownRenderer.js';

/**
 * Opens a clean print-ready academic document with KaTeX math styles so Mac/iPad/iPhone
 * Save-as-PDF produces crisp vector typography and equations.
 */
export function downloadNoteAsPDF({ title, subject, formattedMarkdown, updatedAt }) {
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

  const printWin = window.open('', '_blank', 'width=900,height=1050');
  if (!printWin) {
    // Fallback to current window print if popup blocked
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
      .pdf-badge {
        background: #eef2ff;
        color: #3730a3;
        padding: 3px 10px;
        border-radius: 999px;
        font-weight: 600;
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
      @media print {
        body { padding: 0; }
      }
    </style>
  </head>
  <body>
    <div class="pdf-header">
      <span class="pdf-badge">${safeSubject}</span>
      <span>NOTESA • ${dateStr}</span>
    </div>
    <article>${renderedHtml}</article>
    <script>
      window.addEventListener('load', () => {
        setTimeout(() => { window.focus(); window.print(); }, 250);
      });
    </script>
  </body>
</html>`);
  printWin.document.close();
}
