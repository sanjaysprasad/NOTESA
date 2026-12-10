import React from 'react';

export default function NotesaLogo({ size = 34, showWordmark = true, subtitle = '' }) {
  return (
    <div className="notesa-brand">
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="notesa-logo-svg"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="notesaLogoGrad" x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#4F46E5" />
            <stop offset="55%" stopColor="#6366F1" />
            <stop offset="100%" stopColor="#06B6D4" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="60" height="60" rx="16" fill="url(#notesaLogoGrad)" />
        <rect x="3" y="3" width="58" height="58" rx="15" stroke="rgba(255,255,255,0.22)" strokeWidth="2" />
        <rect x="13" y="26" width="4" height="12" rx="2" fill="rgba(255,255,255,0.85)" />
        <rect x="20" y="19" width="4" height="26" rx="2" fill="#FFFFFF" />
        <rect x="27" y="23" width="4" height="18" rx="2" fill="rgba(255,255,255,0.9)" />
        <path d="M36 45L44 18L51 37L40 46L36 45Z" fill="#FFFFFF" />
        <circle cx="44" cy="31" r="2.3" fill="#4F46E5" />
        <path d="M44 33.3V42" stroke="#4F46E5" strokeWidth="2" strokeLinecap="round" />
        <circle cx="49" cy="15" r="2.5" fill="#A5F3FC" />
      </svg>
      {showWordmark && (
        <div className="notesa-wordmark-wrap">
          <span className="notesa-wordmark">NOTESA</span>
          {subtitle && <span className="notesa-subtitle">{subtitle}</span>}
        </div>
      )}
    </div>
  );
}
