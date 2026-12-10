import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../server/index.js';

async function startTestServer() {
  const { app, db } = createApp({ dbPath: ':memory:' });
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  return {
    baseUrl,
    close: async () => {
      await new Promise((resolve) => server.close(resolve));
      db.close();
    },
  };
}

async function jsonReq(baseUrl, path, { method = 'GET', body, token } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  return { status: res.status, data };
}

test('auth: register with username/email, login, Google dev login, and user-scoped notes CRUD', async () => {
  const srv = await startTestServer();
  try {
    // 1. Register user A with username only
    const regA = await jsonReq(srv.baseUrl, '/api/auth/register', {
      method: 'POST',
      body: { username: 'alice_chem', displayName: 'Alice', password: 'password123' },
    });
    assert.equal(regA.status, 201);
    assert.ok(regA.data.token);
    assert.equal(regA.data.user.username, 'alice_chem');

    // 2. Duplicate username rejected
    const dupA = await jsonReq(srv.baseUrl, '/api/auth/register', {
      method: 'POST',
      body: { username: 'alice_chem', password: 'password123' },
    });
    assert.equal(dupA.status, 409);

    // 3. Login user A
    const loginA = await jsonReq(srv.baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { identifier: 'alice_chem', password: 'password123' },
    });
    assert.equal(loginA.status, 200);
    const tokenA = loginA.data.token;

    // 4. Register user B with email + password
    const regB = await jsonReq(srv.baseUrl, '/api/auth/register', {
      method: 'POST',
      body: { email: 'bob@university.edu', password: 'password123' },
    });
    assert.equal(regB.status, 201);
    const tokenB = regB.data.token;

    // 5. Google dev sign-in
    const gRes = await jsonReq(srv.baseUrl, '/api/auth/google', {
      method: 'POST',
      body: { demoProfile: { email: 'carol@gmail.com', name: 'Carol' } },
    });
    assert.equal(gRes.status, 200);
    assert.equal(gRes.data.user.authProvider, 'google');

    // 6. User A creates a note with Apple Pencil sketches and direct-on-note overlay ink
    const created = await jsonReq(srv.baseUrl, '/api/notes', {
      method: 'POST',
      token: tokenA,
      body: {
        title: 'Wave Optics',
        subject: 'Physics',
        rawTranscript: 'alpha squared plus beta squared equals gamma squared',
        formattedMarkdown: '# Wave Optics\n\nα² + β² = γ²',
        durationSeconds: 90,
        sketches: [{ id: 'sk_1', title: 'Diagram', dataUrl: 'data:image/png;base64,AAA' }],
        overlayAnnotation: {
          strokes: [{ tool: 'pen', color: '#dc2626', width: 2, points: [{ x: 0.1, y: 0.2, p: 0.5 }] }],
          dataUrl: 'data:image/png;base64,BBB',
        },
      },
    });
    assert.equal(created.status, 201);
    assert.equal(created.data.note.sketches.length, 1);
    assert.equal(created.data.note.overlayAnnotation.strokes.length, 1);
    assert.equal(created.data.note.overlayAnnotation.dataUrl, 'data:image/png;base64,BBB');
    const noteId = created.data.note.id;

    // 7. User A lists and updates note
    const listA = await jsonReq(srv.baseUrl, '/api/notes', { token: tokenA });
    assert.equal(listA.data.notes.length, 1);

    const updA = await jsonReq(srv.baseUrl, `/api/notes/${noteId}`, {
      method: 'PUT',
      token: tokenA,
      body: { title: 'Wave Optics Updated' },
    });
    assert.equal(updA.status, 200);
    assert.equal(updA.data.note.title, 'Wave Optics Updated');

    // 8. User B cannot access or delete User A's note
    const getB = await jsonReq(srv.baseUrl, `/api/notes/${noteId}`, { token: tokenB });
    assert.equal(getB.status, 404);

    // 9. User A deletes note
    const delA = await jsonReq(srv.baseUrl, `/api/notes/${noteId}`, {
      method: 'DELETE',
      token: tokenA,
    });
    assert.equal(delA.status, 200);
    assert.equal(delA.data.deleted, true);
  } finally {
    await srv.close();
  }
});
