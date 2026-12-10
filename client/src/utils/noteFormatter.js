import { parseSpokenSTEM, isEquationLike, toLatexEquation } from './stemParser.js';
import { detectLectureSubject } from './subjectDetector.js';

/**
 * Formats a raw or partially parsed lecture transcript into structured, readable Markdown notes
 * with automatic subject detection, extracted Key Concepts, Equations & Matrices (LaTeX + Unicode),
 * and organized Lecture Notes.
 */
export function formatLectureNotes({
  rawTranscript = '',
  title = 'Lecture Notes',
  subject = 'Auto',
  durationSeconds = 0,
  recordedAt = new Date().toISOString(),
}) {
  const cleaned = parseSpokenSTEM(rawTranscript);
  const detected =
    !subject || subject === 'Auto' || subject === 'General'
      ? detectLectureSubject(`${title}\n${rawTranscript}\n${cleaned}`)
      : { subject };
  const resolvedSubject =
    subject && subject !== 'Auto'
      ? subject
      : detected.subject || 'General';

  const dateLabel = new Date(recordedAt).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const mins = Math.floor((durationSeconds || 0) / 60);
  const secs = (durationSeconds || 0) % 60;
  const durationLabel = `${mins}m ${String(secs).padStart(2, '0')}s`;

  if (!cleaned.trim()) {
    return [
      `# ${title || 'Lecture Notes'}`,
      '',
      `**Subject:** ${resolvedSubject} | **Date:** ${dateLabel} | **Duration:** ${durationLabel}`,
      '',
      '## Key Concepts',
      '- Start recording or type notes here.',
      '',
      '## Equations & Formulas',
      '- Spoken math, matrices, and chemical equations will appear here automatically.',
      '',
      '## Detailed Lecture Notes',
      '- Ready to capture your lecture.',
      '',
    ].join('\n');
  }

  const rawSegments = cleaned
    .split(/(?<=[.?!])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const equations = [];
  const definitions = [];
  const notesPoints = [];

  const definitionCue = /\b(?:is defined as|means|refers to|states that|is the|are the|called)\b/i;

  for (const seg of rawSegments) {
    const normalized = seg.charAt(0).toUpperCase() + seg.slice(1);
    if (isEquationLike(seg)) {
      const stripped = seg
        .replace(/^(?:also|and|so|then|next|first|second|here|thus|therefore|consider|we\s+have|note\s+that|let)\s+/i, '')
        .trim();
      const matrixMatch = stripped.match(/(?:[A-Z]\s*=\s*)?(?:det)?\[(?:\[[^\]]+\](?:\s*;\s*\[[^\]]+\])+)\]/);
      const eqMatch = stripped.match(
        /(?:[A-Za-z0-9α-ωΑ-Ω₀-₉⁰-⁹⁺⁻²³()√∛∫∬∑∏\s/*+\-.,|!]+(?:[=≠≤≥≈∝→⇌⇒])[A-Za-z0-9α-ωΑ-Ω₀-₉⁰-⁹⁺⁻²³()√∛∫∬∑∏\s/*+\-.,|!]+)/
      );
      const eqText = (matrixMatch ? matrixMatch[0] : eqMatch ? eqMatch[0] : stripped)
        .trim()
        .replace(/[.,;]+$/, '');
      equations.push({
        unicode: eqText,
        latex: toLatexEquation(eqText),
        context: normalized,
      });
      notesPoints.push(normalized);
    } else if (definitionCue.test(seg) && seg.length <= 240) {
      definitions.push(normalized);
      notesPoints.push(normalized);
    } else {
      notesPoints.push(normalized);
    }
  }

  const lines = [
    `# ${title || 'Lecture Notes'}`,
    '',
    `**Subject:** ${resolvedSubject} | **Date:** ${dateLabel} | **Duration:** ${durationLabel}`,
    '',
  ];

  lines.push('## Key Concepts & Definitions');
  if (definitions.length > 0) {
    for (const def of definitions.slice(0, 8)) {
      lines.push(`- ${def}`);
    }
  } else {
    lines.push(`- ${notesPoints[0]}`);
  }
  lines.push('');

  lines.push('## Equations, Matrices & Reactions');
  if (equations.length > 0) {
    const seen = new Set();
    for (const eq of equations) {
      if (seen.has(eq.unicode)) continue;
      seen.add(eq.unicode);
      lines.push(`- \`${eq.unicode}\``);
      lines.push('');
      lines.push(`$$${eq.latex}$$`);
      lines.push('');
    }
  } else {
    lines.push('- *No equations detected yet. Speak equations, trig/log functions, matrices, or chemical reactions.*');
    lines.push('');
  }

  lines.push('## Detailed Lecture Notes');
  for (const point of notesPoints) {
    lines.push(`- ${point}`);
  }
  lines.push('');

  return lines.join('\n');
}
