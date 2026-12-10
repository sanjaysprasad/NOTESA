import React, { useEffect, useRef, useState } from 'react';
import { Sparkles, Lock, Mail, User, Chrome, ArrowRight, Sun, Moon } from 'lucide-react';
import { apiRequest, setStoredToken } from '../utils/api.js';
import NotesaLogo from './NotesaLogo.jsx';

export default function AuthScreen({ googleClientId, onAuthSuccess, theme, onToggleTheme }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [identifier, setIdentifier] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Local dev Google prompt when GOOGLE_CLIENT_ID is not configured
  const [showDevGoogleModal, setShowDevGoogleModal] = useState(false);
  const [googleEmail, setGoogleEmail] = useState('');
  const [googleName, setGoogleName] = useState('');
  const googleBtnRef = useRef(null);

  useEffect(() => {
    if (!googleClientId || !window.google?.accounts?.id || !googleBtnRef.current) return;
    try {
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (response) => {
          setError('');
          setLoading(true);
          try {
            const data = await apiRequest('/api/auth/google', {
              method: 'POST',
              body: JSON.stringify({ credential: response.credential }),
            });
            setStoredToken(data.token);
            onAuthSuccess(data.user);
          } catch (err) {
            setError(err.message);
          } finally {
            setLoading(false);
          }
        },
      });
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: 'outline',
        size: 'large',
        width: '100%',
        text: 'continue_with',
      });
    } catch {
      // fallback button remains visible
    }
  }, [googleClientId, onAuthSuccess]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      let data;
      if (mode === 'login') {
        data = await apiRequest('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ identifier, password }),
        });
      } else {
        data = await apiRequest('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            email: email.trim() || undefined,
            username: username.trim() || undefined,
            displayName: displayName.trim() || undefined,
            password,
          }),
        });
      }
      setStoredToken(data.token);
      onAuthSuccess(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleDevGoogleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await apiRequest('/api/auth/google', {
        method: 'POST',
        body: JSON.stringify({
          demoProfile: {
            email: googleEmail.trim(),
            name: googleName.trim() || undefined,
          },
        }),
      });
      setStoredToken(data.token);
      onAuthSuccess(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-shell">
      <div className="auth-card">
        <div className="auth-top-bar">
          <NotesaLogo size={46} subtitle="Live STEM Voice Notes" />
          {onToggleTheme && (
            <button
              type="button"
              className="theme-toggle-btn"
              onClick={onToggleTheme}
              title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} theme`}
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          )}
        </div>

        <div className="auth-feature-pills">
          <span><Sparkles size={13} /> α β γ Δ Greek Symbols</span>
          <span>∑ ∫ Math &amp; Chemical Equations</span>
          <span>PDF Export</span>
        </div>

        <div className="auth-tabs" role="tablist">
          <button
            type="button"
            className={mode === 'login' ? 'active' : ''}
            onClick={() => {
              setMode('login');
              setError('');
            }}
          >
            Sign In
          </button>
          <button
            type="button"
            className={mode === 'register' ? 'active' : ''}
            onClick={() => {
              setMode('register');
              setError('');
            }}
          >
            Create Account
          </button>
        </div>

        {error && <div className="alert-error">{error}</div>}

        <form onSubmit={handleSubmit} className="auth-form">
          {mode === 'login' ? (
            <>
              <label className="field">
                <span>Email or Username</span>
                <div className="input-wrap">
                  <User size={16} />
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="you@university.edu or username"
                    autoComplete="username"
                  />
                </div>
              </label>
              <label className="field">
                <span>Password</span>
                <div className="input-wrap">
                  <Lock size={16} />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    autoComplete="current-password"
                  />
                </div>
              </label>
            </>
          ) : (
            <>
              <label className="field">
                <span>Display Name</span>
                <div className="input-wrap">
                  <User size={16} />
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Alex Rivera"
                    autoComplete="name"
                  />
                </div>
              </label>
              <div className="field-row">
                <label className="field">
                  <span>Email (or leave blank if using username)</span>
                  <div className="input-wrap">
                    <Mail size={16} />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="alex@school.edu"
                      autoComplete="email"
                    />
                  </div>
                </label>
                <label className="field">
                  <span>Username (optional if email provided)</span>
                  <div className="input-wrap">
                    <User size={16} />
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="alex_physics"
                      autoComplete="username"
                    />
                  </div>
                </label>
              </div>
              <label className="field">
                <span>Password (min 6 characters)</span>
                <div className="input-wrap">
                  <Lock size={16} />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Create a strong password"
                    autoComplete="new-password"
                  />
                </div>
              </label>
            </>
          )}

          <button type="submit" className="btn-primary btn-full" disabled={loading}>
            <span>{loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}</span>
            <ArrowRight size={16} />
          </button>
        </form>

        <div className="divider">
          <span>or</span>
        </div>

        {googleClientId ? (
          <div ref={googleBtnRef} className="google-gsi-container" />
        ) : (
          <button
            type="button"
            className="btn-google"
            onClick={() => setShowDevGoogleModal((v) => !v)}
            disabled={loading}
          >
            <Chrome size={18} />
            <span>Continue with Google</span>
          </button>
        )}

        {showDevGoogleModal && !googleClientId && (
          <form onSubmit={handleDevGoogleSubmit} className="dev-google-box">
            <p className="hint-text">
              Local Google Sign-In mode (set <code>GOOGLE_CLIENT_ID</code> in server env for live Google OAuth popup).
            </p>
            <div className="field-row">
              <input
                type="email"
                required
                value={googleEmail}
                onChange={(e) => setGoogleEmail(e.target.value)}
                placeholder="your.name@gmail.com"
              />
              <input
                type="text"
                value={googleName}
                onChange={(e) => setGoogleName(e.target.value)}
                placeholder="Full Name (optional)"
              />
            </div>
            <button type="submit" className="btn-secondary btn-full" disabled={loading}>
              Sign In with Google Account
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
