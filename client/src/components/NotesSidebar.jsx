import React, { useMemo, useRef, useState } from 'react';
import { Plus, Search, Trash2, BookOpen, LogOut, Settings, Clock, Upload } from 'lucide-react';
import { parseImportedNoteFile } from '../utils/noteExportImport.js';
import NotesaLogo from './NotesaLogo.jsx';

export default function NotesSidebar({
  user,
  notes,
  activeNoteId,
  onSelectNote,
  onNewNote,
  onImportNote,
  onDeleteNote,
  onOpenSettings,
  onLogout,
  mobileOpen,
  onCloseMobile,
}) {
  const [query, setQuery] = useState('');
  const fileInputRef = useRef(null);

  async function handleFileSelected(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const imported = await parseImportedNoteFile(file);
      onImportNote(imported);
      onCloseMobile();
    } catch (err) {
      alert(err.message || 'Could not import note file');
    }
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter(
      (n) =>
        (n.title || '').toLowerCase().includes(q) ||
        (n.subject || '').toLowerCase().includes(q) ||
        (n.formattedMarkdown || '').toLowerCase().includes(q)
    );
  }, [notes, query]);

  return (
    <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}>
      <div className="sidebar-header">
        <div className="sidebar-brand-row">
          <NotesaLogo size={32} subtitle="STEM Notes" />
        </div>
        <div className="user-pill">
          <div className="user-avatar">
            {(user?.displayName || user?.username || user?.email || 'S').charAt(0).toUpperCase()}
          </div>
          <div className="user-meta">
            <strong>{user?.displayName || user?.username || 'Student'}</strong>
            <span>{user?.email || `@${user?.username}`}</span>
          </div>
        </div>
        <div className="sidebar-action-row">
          <button type="button" className="btn-new-note" onClick={() => { onNewNote(); onCloseMobile(); }}>
            <Plus size={16} />
            <span>New Lecture</span>
          </button>
          <button
            type="button"
            className="btn-import-note"
            onClick={() => fileInputRef.current?.click()}
            title="Import previously downloaded .notesa.json or .md note to edit"
          >
            <Upload size={15} />
            <span>Import</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.md,.txt"
            style={{ display: 'none' }}
            onChange={handleFileSelected}
          />
        </div>
      </div>

      <div className="sidebar-search">
        <Search size={15} />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search notes, subjects, equations..."
        />
      </div>

      <div className="notes-list">
        {filtered.length === 0 ? (
          <div className="empty-notes">
            <BookOpen size={24} />
            <p>{query ? 'No matching notes' : 'No saved notes yet'}</p>
          </div>
        ) : (
          filtered.map((n) => (
            <div
              key={n.id}
              className={`note-item ${n.id === activeNoteId ? 'active' : ''}`}
              onClick={() => {
                onSelectNote(n);
                onCloseMobile();
              }}
            >
              <div className="note-item-top">
                <span className="subject-tag">{n.subject || 'General'}</span>
                <button
                  type="button"
                  className="delete-note-btn"
                  title="Delete note"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteNote(n.id);
                  }}
                >
                  <Trash2 size={14} />
                </button>
              </div>
              <h4>{n.title || 'Untitled Lecture'}</h4>
              <div className="note-item-meta">
                <span><Clock size={12} /> {new Date(n.updatedAt).toLocaleDateString()}</span>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="sidebar-footer">
        <button type="button" className="footer-btn" onClick={onOpenSettings}>
          <Settings size={15} />
          <span>Settings &amp; iOS Guide</span>
        </button>
        <button type="button" className="footer-btn danger" onClick={onLogout}>
          <LogOut size={15} />
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  );
}
