// Export and re-import editable NOTESA note files (.notesa.json and .md)

function safeSlug(title) {
  return (title || 'notesa-note')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'notesa-note';
}

function triggerDownload(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadEditableNotesaFile(note) {
  const payload = {
    app: 'NOTESA',
    version: 1,
    exportedAt: new Date().toISOString(),
    note: {
      title: note.title || 'Untitled Lecture',
      subject: note.subject || 'General',
      rawTranscript: note.rawTranscript || '',
      formattedMarkdown: note.formattedMarkdown || '',
      durationSeconds: Number(note.durationSeconds) || 0,
      tags: Array.isArray(note.tags) ? note.tags : [],
      sketches: Array.isArray(note.sketches) ? note.sketches : [],
      overlayAnnotation: note.overlayAnnotation || { strokes: [], dataUrl: '' },
    },
  };
  triggerDownload(
    `${safeSlug(note.title)}.notesa.json`,
    JSON.stringify(payload, null, 2),
    'application/json'
  );
}

export function downloadMarkdownFile(note) {
  triggerDownload(
    `${safeSlug(note.title)}.md`,
    note.formattedMarkdown || '',
    'text/markdown;charset=utf-8'
  );
}

export async function parseImportedNoteFile(file) {
  const text = await file.text();
  const lowerName = (file.name || '').toLowerCase();

  if (lowerName.endsWith('.json') || text.trim().startsWith('{')) {
    const parsed = JSON.parse(text);
    const n = parsed.note || parsed;
    return {
      title: n.title || file.name.replace(/\.notesa\.json$|\.json$/i, ''),
      subject: n.subject || 'General',
      rawTranscript: n.rawTranscript || '',
      formattedMarkdown: n.formattedMarkdown || '',
      durationSeconds: Number(n.durationSeconds) || 0,
      tags: Array.isArray(n.tags) ? n.tags : [],
      sketches: Array.isArray(n.sketches) ? n.sketches : [],
      overlayAnnotation: n.overlayAnnotation || { strokes: [], dataUrl: '' },
    };
  }

  // Plain Markdown or text file
  const headingMatch = text.match(/^#\s+(.+)$/m);
  return {
    title: headingMatch ? headingMatch[1].trim() : file.name.replace(/\.(md|txt)$/i, ''),
    subject: 'Auto',
    rawTranscript: '',
    formattedMarkdown: text,
    durationSeconds: 0,
    tags: [],
    sketches: [],
    overlayAnnotation: { strokes: [], dataUrl: '' },
  };
}
