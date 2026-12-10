import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

const DEFAULT_DB_DIR = path.resolve(import.meta.dirname, '..', 'data');

export function openDatabase(dbPath = process.env.NOTESA_DB || process.env.LECTURE_SCRIBE_DB || path.join(DEFAULT_DB_DIR, 'notesa.db')) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE,
      email TEXT UNIQUE,
      display_name TEXT NOT NULL,
      password_hash TEXT,
      google_sub TEXT UNIQUE,
      avatar_url TEXT,
      auth_provider TEXT NOT NULL DEFAULT 'local',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notes (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      subject TEXT NOT NULL DEFAULT 'General',
      raw_transcript TEXT NOT NULL DEFAULT '',
      formatted_markdown TEXT NOT NULL DEFAULT '',
      duration_seconds INTEGER NOT NULL DEFAULT 0,
      tags TEXT NOT NULL DEFAULT '[]',
      sketches TEXT NOT NULL DEFAULT '[]',
      overlay_annotation TEXT NOT NULL DEFAULT '{"strokes":[],"dataUrl":""}',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_notes_user_updated ON notes(user_id, updated_at DESC);
  `);

  // Safe migrations for existing databases
  const columns = db.prepare(`PRAGMA table_info(notes)`).all();
  if (!columns.some((c) => c.name === 'sketches')) {
    db.exec(`ALTER TABLE notes ADD COLUMN sketches TEXT NOT NULL DEFAULT '[]'`);
  }
  if (!columns.some((c) => c.name === 'overlay_annotation')) {
    db.exec(`ALTER TABLE notes ADD COLUMN overlay_annotation TEXT NOT NULL DEFAULT '{"strokes":[],"dataUrl":""}'`);
  }

  return db;
}

export function normalizeIdentifier(value) {
  return String(value || '').trim().toLowerCase();
}

export function sanitizeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    displayName: row.display_name,
    avatarUrl: row.avatar_url || null,
    authProvider: row.auth_provider,
    createdAt: row.created_at,
  };
}

export function sanitizeNote(row) {
  if (!row) return null;
  let parsedTags = [];
  let parsedSketches = [];
  let parsedOverlay = { strokes: [], dataUrl: '' };
  try {
    parsedTags = JSON.parse(row.tags || '[]');
  } catch {
    parsedTags = [];
  }
  try {
    parsedSketches = JSON.parse(row.sketches || '[]');
  } catch {
    parsedSketches = [];
  }
  try {
    parsedOverlay = JSON.parse(row.overlay_annotation || '{"strokes":[],"dataUrl":""}');
  } catch {
    parsedOverlay = { strokes: [], dataUrl: '' };
  }
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    subject: row.subject,
    rawTranscript: row.raw_transcript,
    formattedMarkdown: row.formatted_markdown,
    durationSeconds: row.duration_seconds,
    tags: Array.isArray(parsedTags) ? parsedTags : [],
    sketches: Array.isArray(parsedSketches) ? parsedSketches : [],
    overlayAnnotation:
      parsedOverlay && typeof parsedOverlay === 'object'
        ? { strokes: Array.isArray(parsedOverlay.strokes) ? parsedOverlay.strokes : [], dataUrl: parsedOverlay.dataUrl || '' }
        : { strokes: [], dataUrl: '' },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function createStore(db) {
  const stmts = {
    insertUser: db.prepare(`
      INSERT INTO users (id, username, email, display_name, password_hash, google_sub, avatar_url, auth_provider, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `),
    findById: db.prepare(`SELECT * FROM users WHERE id = ?`),
    findByEmail: db.prepare(`SELECT * FROM users WHERE lower(email) = lower(?)`),
    findByUsername: db.prepare(`SELECT * FROM users WHERE lower(username) = lower(?)`),
    findByGoogleSub: db.prepare(`SELECT * FROM users WHERE google_sub = ?`),
    linkGoogleSub: db.prepare(`UPDATE users SET google_sub = ?, avatar_url = COALESCE(?, avatar_url) WHERE id = ?`),
    listNotes: db.prepare(`SELECT * FROM notes WHERE user_id = ? ORDER BY updated_at DESC`),
    getNote: db.prepare(`SELECT * FROM notes WHERE id = ? AND user_id = ?`),
    insertNote: db.prepare(`
      INSERT INTO notes (id, user_id, title, subject, raw_transcript, formatted_markdown, duration_seconds, tags, sketches, overlay_annotation, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `),
    updateNote: db.prepare(`
      UPDATE notes
      SET title = ?, subject = ?, raw_transcript = ?, formatted_markdown = ?, duration_seconds = ?, tags = ?, sketches = ?, overlay_annotation = ?, updated_at = ?
      WHERE id = ? AND user_id = ?
    `),
    deleteNote: db.prepare(`DELETE FROM notes WHERE id = ? AND user_id = ?`),
  };

  return {
    createLocalUser({ username, email, displayName, passwordHash }) {
      const id = crypto.randomUUID();
      const now = new Date().toISOString();
      const cleanUsername = username ? normalizeIdentifier(username) : null;
      const cleanEmail = email ? normalizeIdentifier(email) : null;
      const finalDisplayName = (displayName || username || (cleanEmail ? cleanEmail.split('@')[0] : 'Student')).trim();

      stmts.insertUser.run(
        id,
        cleanUsername,
        cleanEmail,
        finalDisplayName,
        passwordHash,
        null,
        null,
        'local',
        now
      );
      return sanitizeUser(stmts.findById.get(id));
    },

    findUserByIdentifier(identifier) {
      const clean = normalizeIdentifier(identifier);
      if (!clean) return null;
      if (clean.includes('@')) {
        return stmts.findByEmail.get(clean) || stmts.findByUsername.get(clean) || null;
      }
      return stmts.findByUsername.get(clean) || stmts.findByEmail.get(clean) || null;
    },

    getUserById(id) {
      return sanitizeUser(stmts.findById.get(id));
    },

    upsertGoogleUser({ sub, email, name, picture }) {
      const cleanEmail = email ? normalizeIdentifier(email) : null;
      let existing = stmts.findByGoogleSub.get(sub);
      if (!existing && cleanEmail) {
        existing = stmts.findByEmail.get(cleanEmail);
        if (existing) {
          stmts.linkGoogleSub.run(sub, picture || null, existing.id);
          existing = stmts.findById.get(existing.id);
        }
      }
      if (existing) {
        return sanitizeUser(existing);
      }

      const id = crypto.randomUUID();
      const now = new Date().toISOString();
      const baseUsername = (cleanEmail ? cleanEmail.split('@')[0] : 'google_user').replace(/[^a-z0-9_]/g, '_');
      let candidateUsername = baseUsername;
      if (stmts.findByUsername.get(candidateUsername)) {
        candidateUsername = `${baseUsername}_${id.slice(0, 4)}`;
      }
      stmts.insertUser.run(
        id,
        candidateUsername,
        cleanEmail,
        (name || candidateUsername).trim(),
        null,
        sub,
        picture || null,
        'google',
        now
      );
      return sanitizeUser(stmts.findById.get(id));
    },

    listNotes(userId) {
      return stmts.listNotes.all(userId).map(sanitizeNote);
    },

    getNote(userId, noteId) {
      return sanitizeNote(stmts.getNote.get(noteId, userId));
    },

    createNote(userId, { title, subject, rawTranscript, formattedMarkdown, durationSeconds, tags, sketches, overlayAnnotation }) {
      const id = crypto.randomUUID();
      const now = new Date().toISOString();
      const safeOverlay = overlayAnnotation && typeof overlayAnnotation === 'object'
        ? { strokes: Array.isArray(overlayAnnotation.strokes) ? overlayAnnotation.strokes : [], dataUrl: overlayAnnotation.dataUrl || '' }
        : { strokes: [], dataUrl: '' };
      stmts.insertNote.run(
        id,
        userId,
        String(title || 'Untitled Lecture').trim(),
        String(subject || 'General').trim(),
        String(rawTranscript || ''),
        String(formattedMarkdown || ''),
        Number(durationSeconds) || 0,
        JSON.stringify(Array.isArray(tags) ? tags : []),
        JSON.stringify(Array.isArray(sketches) ? sketches : []),
        JSON.stringify(safeOverlay),
        now,
        now
      );
      return sanitizeNote(stmts.getNote.get(id, userId));
    },

    updateNote(userId, noteId, { title, subject, rawTranscript, formattedMarkdown, durationSeconds, tags, sketches, overlayAnnotation }) {
      const existing = stmts.getNote.get(noteId, userId);
      if (!existing) return null;
      const now = new Date().toISOString();
      const safeOverlay = overlayAnnotation && typeof overlayAnnotation === 'object'
        ? { strokes: Array.isArray(overlayAnnotation.strokes) ? overlayAnnotation.strokes : [], dataUrl: overlayAnnotation.dataUrl || '' }
        : null;
      stmts.updateNote.run(
        title !== undefined ? String(title).trim() : existing.title,
        subject !== undefined ? String(subject).trim() : existing.subject,
        rawTranscript !== undefined ? String(rawTranscript) : existing.raw_transcript,
        formattedMarkdown !== undefined ? String(formattedMarkdown) : existing.formatted_markdown,
        durationSeconds !== undefined ? Number(durationSeconds) || 0 : existing.duration_seconds,
        tags !== undefined ? JSON.stringify(Array.isArray(tags) ? tags : []) : existing.tags,
        sketches !== undefined ? JSON.stringify(Array.isArray(sketches) ? sketches : []) : existing.sketches,
        safeOverlay !== null ? JSON.stringify(safeOverlay) : existing.overlay_annotation,
        now,
        noteId,
        userId
      );
      return sanitizeNote(stmts.getNote.get(noteId, userId));
    },

    deleteNote(userId, noteId) {
      const result = stmts.deleteNote.run(noteId, userId);
      return result.changes > 0;
    },
  };
}
