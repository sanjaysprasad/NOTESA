# NOTESA — Live STEM Voice-to-Notes App

Works on **Mac, iPad, and iPhone** as a full-stack Web App / PWA, with optional **Capacitor iOS/iPadOS** wrapping for true locked-screen background microphone recording.

## Features
- **Live Microphone Recording & Transcription**: Real-time Web Speech API capture with automatic continuous restart, live audio waveform, Wake Lock, silent Web Audio keep-alive, Desk Dim mode, and IndexedDB audio chunk backup.
- **Automatic Greek, Math & Chemical Equations**:
  - Greek symbols: `"alpha squared plus beta squared equals gamma squared"` → `α² + β² = γ²`
  - Math expressions: `"E sub n equals n squared times pi squared times h bar squared over two m L squared"` → `Eₙ = n² × π² × ℏ² / 2 m L²` + rendered KaTeX LaTeX
  - Chemical equations: `"two H two plus O two yields two H two O"` → `2H₂ + O₂ → 2H₂O`
- **Structured Notes + Rich Editor + PDF Export**: Auto-organizes Key Concepts, Equations & Reactions, and Detailed Notes; edit with quick STEM symbol toolbar; export crisp vector PDFs.
- **Authentication**: Sign in / Sign up with **Email or Username + Password**, or **Continue with Google** (supports live Google OAuth via `GOOGLE_CLIENT_ID` and local dev mode).

## Run Locally
```bash
npm run build
npm start
```
Then open `http://localhost:4173` on your Mac (or your Mac's local IP on your iPad/iPhone over HTTPS/local network).

For development with hot reload:
```bash
npm run dev:all
```

## iPhone / iPad Locked-Screen Background Recording (Optional Native Wrapper)
iOS Safari suspends browser microphone recording when the screen is locked. To record with the screen off on iPhone/iPad:
1. `npm run build`
2. `npm install @capacitor/core @capacitor/cli @capacitor/ios && npx cap add ios`
3. Merge `ios-background-audio/Info.plist.snippet` (`UIBackgroundModes: audio`) into `ios/App/App/Info.plist`
4. `npx cap open ios` and run on your iPhone/iPad via Xcode.
