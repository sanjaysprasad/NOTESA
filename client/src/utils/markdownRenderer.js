import { marked } from 'marked';
import katex from 'katex';
import DOMPurify from 'dompurify';

marked.setOptions({
  breaks: true,
  gfm: true,
});

function renderKatexSafe(tex, displayMode) {
  try {
    return katex.renderToString(tex.trim(), {
      displayMode,
      throwOnError: false,
      strict: false,
    });
  } catch {
    return `<code>${tex}</code>`;
  }
}

/**
 * Renders Markdown containing $$...$$ display math and $...$ inline math into sanitized HTML.
 */
export function renderMarkdownWithMath(markdownText) {
  if (!markdownText) return '';

  const mathTokens = [];
  let tokenized = String(markdownText);

  // Extract display math $$...$$ first
  tokenized = tokenized.replace(/\$\$([\s\S]+?)\$\$/g, (_, tex) => {
    const idx = mathTokens.length;
    mathTokens.push(`<div class="math-display">${renderKatexSafe(tex, true)}</div>`);
    return `\n\n@@MATH_TOKEN_${idx}@@\n\n`;
  });

  // Extract inline math $...$ (avoid matching currency like $50 unless paired)
  tokenized = tokenized.replace(/(?<!\\)\$([^\n$]+?)\$/g, (_, tex) => {
    const idx = mathTokens.length;
    mathTokens.push(`<span class="math-inline">${renderKatexSafe(tex, false)}</span>`);
    return `@@MATH_TOKEN_${idx}@@`;
  });

  let html = marked.parse(tokenized);

  // Restore rendered KaTeX tokens
  html = html.replace(/@@MATH_TOKEN_(\d+)@@/g, (_, idxStr) => {
    return mathTokens[Number(idxStr)] || '';
  });

  return DOMPurify.sanitize(html, {
    ADD_TAGS: [
      'math', 'semantics', 'mrow', 'mi', 'mo', 'mn', 'msup', 'msub', 'msubsup',
      'mfrac', 'msqrt', 'mroot', 'mover', 'munder', 'mtable', 'mtr', 'mtd', 'annotation',
    ],
    ADD_ATTR: ['class', 'style', 'xmlns', 'encoding', 'aria-hidden'],
  });
}
