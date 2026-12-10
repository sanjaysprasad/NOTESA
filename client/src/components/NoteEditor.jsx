import React, { useMemo, useRef, useState } from 'react';
import {
  Save,
  FileDown,
  Eye,
  Edit3,
  Columns,
  Wand2,
  Check,
  Sparkles,
  PenTool,
  Download,
  Trash2,
} from 'lucide-react';
import { renderMarkdownWithMath } from '../utils/markdownRenderer.js';
import { downloadNoteAsPDF } from '../utils/pdfExport.js';
import { downloadEditableNotesaFile, downloadMarkdownFile } from '../utils/noteExportImport.js';
import { STEM_QUICK_SYMBOLS, parseSpokenSTEM } from '../utils/stemParser.js';
import PencilCanvas from './PencilCanvas.jsx';

export default function NoteEditor({
  note,
  onChangeNote,
  onSave,
  saving,
  justSaved,
  dirty,
  onAiPolish,
  aiEnabled,
  isPolishing,
}) {
  const [viewMode, setViewMode] = useState('split'); // 'preview' | 'edit' | 'split'
  const [pencilModalOpen, setPencilModalOpen] = useState(false);
  const [editingSketch, setEditingSketch] = useState(null);
  const [includePencilSheet, setIncludePencilSheet] = useState(false);
  const textareaRef = useRef(null);

  const renderedHtml = useMemo(
    () => renderMarkdownWithMath(note.formattedMarkdown || ''),
    [note.formattedMarkdown]
  );

  const sketches = Array.isArray(note.sketches) ? note.sketches : [];

  function insertSymbolAtCursor(symbol) {
    const el = textareaRef.current;
    const current = note.formattedMarkdown || '';
    if (!el) {
      onChangeNote({ ...note, formattedMarkdown: current + symbol });
      return;
    }
    const start = el.selectionStart ?? current.length;
    const end = el.selectionEnd ?? current.length;
    const updated = current.slice(0, start) + symbol + current.slice(end);
    onChangeNote({ ...note, formattedMarkdown: updated });
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + symbol.length, start + symbol.length);
    });
  }

  function handleSmartConvertInEditor() {
    const converted = parseSpokenSTEM(note.formattedMarkdown || '');
    onChangeNote({ ...note, formattedMarkdown: converted });
  }

  function handleSaveSketch(sketch) {
    const exists = sketches.some((s) => s.id === sketch.id);
    const updatedSketches = exists
      ? sketches.map((s) => (s.id === sketch.id ? sketch : s))
      : [...sketches, sketch];
    onChangeNote({ ...note, sketches: updatedSketches });
    setPencilModalOpen(false);
    setEditingSketch(null);
  }

  function handleDeleteSketch(sketchId) {
    onChangeNote({
      ...note,
      sketches: sketches.filter((s) => s.id !== sketchId),
    });
  }

  return (
    <div className="editor-shell">
      <div className="editor-toolbar">
        <div className="editor-meta-inputs">
          <input
            type="text"
            className="editor-title-input"
            value={note.title || ''}
            onChange={(e) => onChangeNote({ ...note, title: e.target.value })}
            placeholder="Lecture Title"
          />
          <input
            type="text"
            className="editor-subject-input"
            value={note.subject || ''}
            onChange={(e) => onChangeNote({ ...note, subject: e.target.value })}
            placeholder="Subject"
          />
        </div>

        <div className="editor-actions">
          <div className="segmented-control" role="group" aria-label="Editor view mode">
            <button
              type="button"
              className={viewMode === 'edit' ? 'active' : ''}
              onClick={() => setViewMode('edit')}
              title="Edit Markdown & Equations"
            >
              <Edit3 size={14} /> Edit
            </button>
            <button
              type="button"
              className={viewMode === 'split' ? 'active' : ''}
              onClick={() => setViewMode('split')}
              title="Split Edit & Preview"
            >
              <Columns size={14} /> Split
            </button>
            <button
              type="button"
              className={viewMode === 'preview' ? 'active' : ''}
              onClick={() => setViewMode('preview')}
              title="Formatted Preview"
            >
              <Eye size={14} /> Preview
            </button>
          </div>

          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              setEditingSketch(null);
              setPencilModalOpen(true);
            }}
            title="Write or draw diagrams using Apple Pencil or stylus"
          >
            <PenTool size={15} />
            <span>Apple Pencil / Draw</span>
          </button>

          {aiEnabled && (
            <button
              type="button"
              className="btn-secondary"
              disabled={isPolishing}
              onClick={onAiPolish}
            >
              <Wand2 size={15} />
              <span>{isPolishing ? 'Polishing...' : 'AI Polish'}</span>
            </button>
          )}

          <button
            type="button"
            className="btn-primary"
            onClick={onSave}
            disabled={saving}
          >
            {justSaved ? <Check size={15} /> : <Save size={15} />}
            <span>{saving ? 'Saving...' : justSaved ? 'Saved' : dirty ? 'Save Note*' : 'Save Note'}</span>
          </button>

          <button
            type="button"
            className="btn-secondary"
            onClick={() => downloadEditableNotesaFile(note)}
            title="Download editable .notesa.json file to re-open and edit later"
          >
            <Download size={15} />
            <span>.notesa</span>
          </button>

          <button
            type="button"
            className="btn-secondary"
            onClick={() => downloadMarkdownFile(note)}
            title="Download Markdown (.md)"
          >
            <Download size={15} />
            <span>.md</span>
          </button>

          <label className="pencil-pdf-check" title="Append a blank ruled sheet to the PDF for Apple Pencil annotation">
            <input
              type="checkbox"
              checked={includePencilSheet}
              onChange={(e) => setIncludePencilSheet(e.target.checked)}
            />
            <span>+ Ruled PDF Sheet</span>
          </label>

          <button
            type="button"
            className="btn-pdf"
            onClick={() => downloadNoteAsPDF({ ...note, includePencilSheet })}
          >
            <FileDown size={15} />
            <span>Download PDF</span>
          </button>
        </div>
      </div>

      {viewMode !== 'preview' && (
        <div className="symbol-toolbar">
          <span className="symbol-toolbar-label">Quick STEM Symbols:</span>
          <div className="symbol-buttons">
            {STEM_QUICK_SYMBOLS.map((sym) => (
              <button
                key={sym}
                type="button"
                className="sym-btn"
                onClick={() => insertSymbolAtCursor(sym)}
                title={`Insert ${sym}`}
              >
                {sym}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="btn-chip"
            onClick={handleSmartConvertInEditor}
            title="Convert any spoken Greek/math/chemical words in the editor"
          >
            <Sparkles size={13} /> Auto-Symbolize Text
          </button>
        </div>
      )}

      <div className={`editor-panes mode-${viewMode}`}>
        {viewMode !== 'preview' && (
          <textarea
            ref={textareaRef}
            className="markdown-editor"
            value={note.formattedMarkdown || ''}
            onChange={(e) => onChangeNote({ ...note, formattedMarkdown: e.target.value })}
            placeholder="Edit your formatted notes, $inline math$, $$display equations$$, matrices, or chemical reactions..."
          />
        )}

        {viewMode !== 'edit' && (
          <div className="markdown-preview">
            <div dangerouslySetInnerHTML={{ __html: renderedHtml }} />

            {sketches.length > 0 && (
              <div className="preview-sketches">
                <h2>Handwritten Notes &amp; Diagrams</h2>
                <div className="sketch-grid">
                  {sketches.map((sk) => (
                    <div key={sk.id} className="preview-sketch-card">
                      <div className="preview-sketch-header">
                        <strong>{sk.title || 'Handwritten Page'}</strong>
                        <div className="preview-sketch-actions">
                          <button
                            type="button"
                            className="btn-chip"
                            onClick={() => {
                              setEditingSketch(sk);
                              setPencilModalOpen(true);
                            }}
                          >
                            <PenTool size={13} /> Edit with Pencil
                          </button>
                          <button
                            type="button"
                            className="btn-chip"
                            onClick={() => handleDeleteSketch(sk.id)}
                            title="Delete sketch"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                      <img src={sk.dataUrl} alt={sk.title || 'Handwritten Sketch'} />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {pencilModalOpen && (
        <PencilCanvas
          initialSketch={editingSketch}
          onSaveSketch={handleSaveSketch}
          onCancel={() => {
            setPencilModalOpen(false);
            setEditingSketch(null);
          }}
        />
      )}
    </div>
  );
}
