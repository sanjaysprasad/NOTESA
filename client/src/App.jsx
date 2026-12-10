import React, { useCallback, useEffect, useState } from 'react';
import { Mic, FileText, Menu, X, Sun, Moon } from 'lucide-react';
import AuthScreen from './components/AuthScreen.jsx';
import NotesSidebar from './components/NotesSidebar.jsx';
import RecorderPanel from './components/RecorderPanel.jsx';
import NoteEditor from './components/NoteEditor.jsx';
import SettingsModal from './components/SettingsModal.jsx';
import NotesaLogo from './components/NotesaLogo.jsx';
import { apiRequest, getStoredToken, setStoredToken } from './utils/api.js';
import { formatLectureNotes } from './utils/noteFormatter.js';
import { detectLectureSubject } from './utils/subjectDetector.js';

function createBlankNote() {
  return {
    id: null,
    title: 'Untitled Lecture',
    subject: 'Auto',
    rawTranscript: '',
    formattedMarkdown: formatLectureNotes({
      rawTranscript: '',
      title: 'Untitled Lecture',
      subject: 'Auto',
      durationSeconds: 0,
    }),
    durationSeconds: 0,
    tags: [],
    sketches: [],
    overlayAnnotation: { strokes: [], dataUrl: '' },
    updatedAt: new Date().toISOString(),
  };
}

export default function App() {
  const [user, setUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [googleClientId, setGoogleClientId] = useState(null);
  const [serverAiConfigured, setServerAiConfigured] = useState(false);

  const [notes, setNotes] = useState([]);
  const [activeNote, setActiveNote] = useState(createBlankNote);
  const [activeTab, setActiveTab] = useState('record'); // 'record' | 'editor'
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [isPolishing, setIsPolishing] = useState(false);
  const [toast, setToast] = useState('');

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [theme, setTheme] = useState(() => localStorage.getItem('notesa_theme') || 'dark');
  const [aiConfig, setAiConfig] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('notesa_ai') || '{"provider":"gemini","apiKey":""}');
    } catch {
      return { provider: 'gemini', apiKey: '' };
    }
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('notesa_theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'light' ? '#f8fafc' : '#0b1020');
    }
  }, [theme]);

  function handleToggleTheme() {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }

  function showToast(msg) {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  }

  const loadNotes = useCallback(async () => {
    try {
      const data = await apiRequest('/api/notes');
      setNotes(data.notes || []);
    } catch (err) {
      showToast(err.message);
    }
  }, []);

  useEffect(() => {
    async function bootstrap() {
      try {
        const health = await apiRequest('/api/health');
        setGoogleClientId(health.googleClientId || null);
        setServerAiConfigured(Boolean(health.aiConfigured));
      } catch {
        // ignore health failure
      }

      const token = getStoredToken();
      if (!token) {
        setAuthChecking(false);
        return;
      }
      try {
        const me = await apiRequest('/api/auth/me');
        setUser(me.user);
      } catch {
        setStoredToken('');
      } finally {
        setAuthChecking(false);
      }
    }
    bootstrap();
  }, []);

  useEffect(() => {
    if (user) {
      loadNotes();
    }
  }, [user, loadNotes]);

  function handleSaveAiConfig(next) {
    setAiConfig(next);
    localStorage.setItem('notesa_ai', JSON.stringify(next));
  }

  function handleAuthSuccess(loggedInUser) {
    setUser(loggedInUser);
  }

  function handleLogout() {
    setStoredToken('');
    setUser(null);
    setNotes([]);
    setActiveNote(createBlankNote());
    setDirty(false);
  }

  function handleNewNote() {
    setActiveNote(createBlankNote());
    setActiveTab('record');
    setDirty(false);
  }

  function handleSelectNote(note) {
    setActiveNote(note);
    setActiveTab('editor');
    setDirty(false);
  }

  async function saveCurrentNote(noteOverride) {
    const target = noteOverride || activeNote;
    setSaving(true);
    try {
      let saved;
      if (target.id) {
        const res = await apiRequest(`/api/notes/${target.id}`, {
          method: 'PUT',
          body: JSON.stringify(target),
        });
        saved = res.note;
        setNotes((prev) => prev.map((n) => (n.id === saved.id ? saved : n)));
      } else {
        const res = await apiRequest('/api/notes', {
          method: 'POST',
          body: JSON.stringify(target),
        });
        saved = res.note;
        setNotes((prev) => [saved, ...prev]);
      }
      setActiveNote(saved);
      setDirty(false);
      setJustSaved(true);
      setTimeout(() => setJustSaved(false), 2000);
      return saved;
    } catch (err) {
      showToast(err.message);
      return null;
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteNote(noteId) {
    try {
      await apiRequest(`/api/notes/${noteId}`, { method: 'DELETE' });
      setNotes((prev) => prev.filter((n) => n.id !== noteId));
      if (activeNote.id === noteId) {
        setActiveNote(createBlankNote());
        setDirty(false);
      }
      showToast('Note deleted');
    } catch (err) {
      showToast(err.message);
    }
  }

  async function handleGenerateFormattedNote(rawText, durationSeconds) {
    const detected =
      activeNote.subject === 'Auto' || !activeNote.subject
        ? detectLectureSubject(`${activeNote.title}\n${rawText}`).subject
        : activeNote.subject;
    const formatted = formatLectureNotes({
      rawTranscript: rawText,
      title: activeNote.title,
      subject: detected,
      durationSeconds,
    });
    const updated = {
      ...activeNote,
      subject: detected,
      rawTranscript: rawText,
      durationSeconds,
      formattedMarkdown: formatted,
    };
    setActiveNote(updated);
    setDirty(true);
    setActiveTab('editor');
    await saveCurrentNote(updated);
  }

  async function handleImportNote(imported) {
    const resolvedSubject =
      !imported.subject || imported.subject === 'Auto'
        ? detectLectureSubject(`${imported.title}\n${imported.formattedMarkdown}`).subject
        : imported.subject;
    const newNote = {
      id: null,
      title: imported.title || 'Imported Note',
      subject: resolvedSubject,
      rawTranscript: imported.rawTranscript || '',
      formattedMarkdown: imported.formattedMarkdown || '',
      durationSeconds: imported.durationSeconds || 0,
      tags: imported.tags || [],
      sketches: imported.sketches || [],
      overlayAnnotation: imported.overlayAnnotation || { strokes: [], dataUrl: '' },
      updatedAt: new Date().toISOString(),
    };
    setActiveNote(newNote);
    setActiveTab('editor');
    await saveCurrentNote(newNote);
    showToast('Imported editable note!');
  }

  async function handleAiPolish() {
    if (!activeNote.rawTranscript?.trim() && !activeNote.formattedMarkdown?.trim()) return;
    setIsPolishing(true);
    try {
      const res = await apiRequest('/api/ai/polish', {
        method: 'POST',
        body: JSON.stringify({
          transcript: activeNote.rawTranscript || activeNote.formattedMarkdown,
          subject: activeNote.subject,
          title: activeNote.title,
          provider: aiConfig.provider,
          apiKey: aiConfig.apiKey || undefined,
        }),
      });
      const updated = { ...activeNote, formattedMarkdown: res.markdown };
      setActiveNote(updated);
      setDirty(true);
      setActiveTab('editor');
      showToast('Note polished with AI!');
    } catch (err) {
      showToast(err.message);
    } finally {
      setIsPolishing(false);
    }
  }

  if (authChecking) {
    return (
      <div className="loading-screen">
        <div className="spinner" />
        <p>Loading NOTESA...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthScreen
        googleClientId={googleClientId}
        onAuthSuccess={handleAuthSuccess}
        theme={theme}
        onToggleTheme={handleToggleTheme}
      />
    );
  }

  const aiEnabled = Boolean(serverAiConfigured || aiConfig.apiKey?.trim());

  return (
    <div className="app-layout">
      <NotesSidebar
        user={user}
        notes={notes}
        activeNoteId={activeNote.id}
        onSelectNote={handleSelectNote}
        onNewNote={handleNewNote}
        onImportNote={handleImportNote}
        onDeleteNote={handleDeleteNote}
        onOpenSettings={() => setSettingsOpen(true)}
        onLogout={handleLogout}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      {mobileSidebarOpen && (
        <div className="sidebar-backdrop" onClick={() => setMobileSidebarOpen(false)} />
      )}

      <main className="main-stage">
        <header className="top-nav">
          <div className="top-nav-left">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setMobileSidebarOpen((v) => !v)}
              aria-label="Toggle notes drawer"
            >
              {mobileSidebarOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
            <div className="topnav-brand-mobile">
              <NotesaLogo size={26} />
            </div>
            <div className="nav-tabs" role="tablist">
              <button
                type="button"
                className={activeTab === 'record' ? 'active' : ''}
                onClick={() => setActiveTab('record')}
              >
                <Mic size={16} />
                <span>Record Lecture</span>
              </button>
              <button
                type="button"
                className={activeTab === 'editor' ? 'active' : ''}
                onClick={() => setActiveTab('editor')}
              >
                <FileText size={16} />
                <span>Formatted Note &amp; PDF</span>
              </button>
            </div>
          </div>

          <div className="top-nav-right">
            {toast && <div className="toast-pill">{toast}</div>}
            <button
              type="button"
              className="theme-toggle-btn"
              onClick={handleToggleTheme}
              title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} mode`}
              aria-label="Switch theme"
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
              <span className="theme-label">{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>
          </div>
        </header>

        <div className="stage-content">
          {activeTab === 'record' ? (
            <RecorderPanel
              title={activeNote.title}
              subject={activeNote.subject}
              onTitleChange={(title) => {
                setActiveNote((prev) => ({ ...prev, title }));
                setDirty(true);
              }}
              onSubjectChange={(subject) => {
                setActiveNote((prev) => ({ ...prev, subject }));
                setDirty(true);
              }}
              rawTranscript={activeNote.rawTranscript}
              onTranscriptChange={(rawTranscript) => {
                setActiveNote((prev) => ({ ...prev, rawTranscript }));
                setDirty(true);
              }}
              onGenerateFormattedNote={handleGenerateFormattedNote}
              onAiPolish={handleAiPolish}
              aiEnabled={aiEnabled}
              isPolishing={isPolishing}
            />
          ) : (
            <NoteEditor
              note={activeNote}
              onChangeNote={(updated) => {
                setActiveNote(updated);
                setDirty(true);
              }}
              onSave={() => saveCurrentNote()}
              saving={saving}
              justSaved={justSaved}
              dirty={dirty}
              onAiPolish={handleAiPolish}
              aiEnabled={aiEnabled}
              isPolishing={isPolishing}
            />
          )}
        </div>
      </main>

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        aiConfig={aiConfig}
        onSaveAiConfig={handleSaveAiConfig}
        googleClientId={googleClientId}
      />
    </div>
  );
}
