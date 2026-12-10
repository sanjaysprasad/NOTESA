import React from 'react';
import { X, Sparkles, Smartphone, ShieldCheck } from 'lucide-react';

export default function SettingsModal({
  open,
  onClose,
  aiConfig,
  onSaveAiConfig,
  googleClientId,
}) {
  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">
            <Sparkles size={18} />
            <h3>Transcription, AI Polish &amp; Device Guide</h3>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close settings">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <section className="settings-section">
            <h4><Sparkles size={15} /> Optional AI Note Polisher</h4>
            <p className="hint-text">
              Live Greek symbols, math equations, and chemical reactions work 100% locally for free.
              Optionally add a Gemini or OpenAI key (kept in your browser only) for one-click AI lecture cleanup.
            </p>
            <label className="field">
              <span>AI Provider</span>
              <select
                value={aiConfig.provider}
                onChange={(e) => onSaveAiConfig({ ...aiConfig, provider: e.target.value })}
              >
                <option value="gemini">Google Gemini</option>
                <option value="openai">OpenAI</option>
              </select>
            </label>
            <label className="field">
              <span>API Key (Optional)</span>
              <input
                type="password"
                value={aiConfig.apiKey}
                onChange={(e) => onSaveAiConfig({ ...aiConfig, apiKey: e.target.value })}
                placeholder="Paste Gemini or OpenAI API key..."
              />
            </label>
          </section>

          <section className="settings-section">
            <h4><Smartphone size={15} /> Screen-Off &amp; Background Recording (Mac, iPad, iPhone)</h4>
            <ul className="guide-list">
              <li>
                <strong>Mac / Desktop:</strong> Recording keeps running when you switch tabs or dim the display,
                using Wake Lock + silent Web Audio keep-alive + IndexedDB chunk backup.
              </li>
              <li>
                <strong>iPhone / iPad (Browser/PWA):</strong> Keep the screen unlocked with NOTESA open —
                Screen Wake Lock keeps the screen dimmed-awake on your desk without interrupting the teacher.
                Audio chunks are saved every 2 seconds locally so you can also download the recording.
              </li>
              <li>
                <strong>iPhone / iPad Locked-Screen Recording:</strong> iOS Safari blocks mic capture when locked.
                This project includes <code>capacitor.config.json</code> &amp; <code>ios-background-audio/Info.plist.snippet</code>
                with <code>UIBackgroundModes: audio</code> so building via Xcode enables true locked-screen recording.
              </li>
            </ul>
          </section>

          <section className="settings-section">
            <h4><ShieldCheck size={15} /> Google OAuth Status</h4>
            <p className="hint-text">
              {googleClientId
                ? `Configured with Google Client ID: ${googleClientId.slice(0, 16)}...`
                : 'Running with local Google Sign-In mode. Set GOOGLE_CLIENT_ID in the server environment to enable live Google OAuth popup.'}
            </p>
          </section>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn-primary" onClick={onClose}>Done</button>
        </div>
      </div>
    </div>
  );
}
