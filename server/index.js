import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import express from 'express';
import cors from 'cors';
import { openDatabase, createStore } from './db.js';
import { hashPassword, verifyPassword, signToken, verifyToken, verifyGoogleCredential } from './auth.js';
import { polishTranscriptWithAI } from './aiPolish.js';

export function createApp({ dbPath } = {}) {
  const db = openDatabase(dbPath);
  const store = createStore(db);
  const app = express();

  app.use(cors({ origin: true, credentials: true }));
  app.use(express.json({ limit: '5mb' }));

  function requireAuth(req, res, next) {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
    const payload = verifyToken(token);
    if (!payload?.sub) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    const user = store.getUserById(payload.sub);
    if (!user) {
      return res.status(401).json({ error: 'Session no longer valid' });
    }
    req.user = user;
    next();
  }

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      googleClientId: process.env.GOOGLE_CLIENT_ID || null,
      aiConfigured: Boolean(process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY),
    });
  });

  app.post('/api/auth/register', (req, res) => {
    try {
      const { username, email, displayName, password } = req.body || {};
      const cleanUsername = username ? String(username).trim() : '';
      const cleanEmail = email ? String(email).trim() : '';

      if (!cleanUsername && !cleanEmail) {
        return res.status(400).json({ error: 'Provide either an email address or a username' });
      }
      if (cleanUsername && !/^[a-zA-Z0-9_.-]{3,30}$/.test(cleanUsername)) {
        return res.status(400).json({ error: 'Username must be 3-30 characters (letters, numbers, _, ., -)' });
      }
      if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return res.status(400).json({ error: 'Please enter a valid email address' });
      }
      if (!password || String(password).length < 6) {
        return res.status(400).json({ error: 'Password must be at least 6 characters' });
      }

      if (cleanEmail && store.findUserByIdentifier(cleanEmail)) {
        return res.status(409).json({ error: 'An account with this email already exists' });
      }
      if (cleanUsername && store.findUserByIdentifier(cleanUsername)) {
        return res.status(409).json({ error: 'This username is already taken' });
      }

      const passwordHash = hashPassword(password);
      const user = store.createLocalUser({
        username: cleanUsername || null,
        email: cleanEmail || null,
        displayName,
        passwordHash,
      });
      const token = signToken({ sub: user.id });
      return res.status(201).json({ user, token });
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Registration failed' });
    }
  });

  app.post('/api/auth/login', (req, res) => {
    try {
      const { identifier, password } = req.body || {};
      if (!identifier || !password) {
        return res.status(400).json({ error: 'Email/username and password are required' });
      }
      const userRow = store.findUserByIdentifier(identifier);
      if (!userRow || !userRow.password_hash || !verifyPassword(password, userRow.password_hash)) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }
      const user = store.getUserById(userRow.id);
      const token = signToken({ sub: user.id });
      return res.json({ user, token });
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Login failed' });
    }
  });

  app.post('/api/auth/google', async (req, res) => {
    try {
      const { credential, demoProfile } = req.body || {};
      let profile;
      if (credential) {
        profile = await verifyGoogleCredential(credential);
      } else if (!process.env.GOOGLE_CLIENT_ID && demoProfile?.email) {
        // Local fallback when GOOGLE_CLIENT_ID is not configured on self-hosted dev instances
        if (process.env.NODE_ENV === 'production') {
          return res.status(400).json({ error: 'GOOGLE_CLIENT_ID must be configured in production' });
        }
        profile = {
          sub: `dev_google_${String(demoProfile.email).toLowerCase()}`,
          email: demoProfile.email,
          name: demoProfile.name || demoProfile.email.split('@')[0],
          picture: null,
        };
      } else {
        return res.status(400).json({ error: 'Missing Google credential' });
      }

      const user = store.upsertGoogleUser(profile);
      const token = signToken({ sub: user.id });
      return res.json({ user, token });
    } catch (err) {
      return res.status(401).json({ error: err.message || 'Google authentication failed' });
    }
  });

  app.get('/api/auth/me', requireAuth, (req, res) => {
    res.json({ user: req.user });
  });

  app.get('/api/notes', requireAuth, (req, res) => {
    const notes = store.listNotes(req.user.id);
    res.json({ notes });
  });

  app.get('/api/notes/:id', requireAuth, (req, res) => {
    const note = store.getNote(req.user.id, req.params.id);
    if (!note) return res.status(404).json({ error: 'Note not found' });
    res.json({ note });
  });

  app.post('/api/notes', requireAuth, (req, res) => {
    const { title, subject, rawTranscript, formattedMarkdown, durationSeconds, tags, sketches, overlayAnnotation } = req.body || {};
    const note = store.createNote(req.user.id, {
      title,
      subject,
      rawTranscript,
      formattedMarkdown,
      durationSeconds,
      tags,
      sketches,
      overlayAnnotation,
    });
    res.status(201).json({ note });
  });

  app.put('/api/notes/:id', requireAuth, (req, res) => {
    const note = store.updateNote(req.user.id, req.params.id, req.body || {});
    if (!note) return res.status(404).json({ error: 'Note not found' });
    res.json({ note });
  });

  app.delete('/api/notes/:id', requireAuth, (req, res) => {
    const deleted = store.deleteNote(req.user.id, req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Note not found' });
    res.json({ deleted: true });
  });

  app.post('/api/ai/polish', requireAuth, async (req, res) => {
    try {
      const { transcript, subject, title, provider, apiKey } = req.body || {};
      const markdown = await polishTranscriptWithAI({ transcript, subject, title, provider, apiKey });
      res.json({ markdown });
    } catch (err) {
      res.status(400).json({ error: err.message || 'AI polish failed' });
    }
  });

  // Serve built client in production (or whenever client/dist exists)
  const distDir = path.resolve(import.meta.dirname, '..', 'client', 'dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get(/^(?!\/api).*/, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  return { app, db, store };
}

const isEntrypoint = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isEntrypoint) {
  const port = Number(process.env.PORT || 4173);
  const { app } = createApp();
  app.listen(port, '0.0.0.0', () => {
    console.log(`NOTESA server listening on http://localhost:${port}`);
  });
}
