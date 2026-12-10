import React, { useEffect, useRef, useState } from 'react';
import {
  Mic,
  Square,
  Pause,
  Play,
  Sparkles,
  Volume2,
  Moon,
  Sun,
  Download,
  FlaskConical,
  Shield,
  Wand2,
} from 'lucide-react';
import { parseSpokenSTEM } from '../utils/stemParser.js';
import { detectLectureSubject } from '../utils/subjectDetector.js';
import {
  requestWakeLock,
  startSilentAudioKeepAlive,
  updateMediaSession,
  saveAudioChunk,
  clearAudioChunks,
} from '../utils/audioBackup.js';

const SAMPLE_LECTURE_SEGMENTS = [
  'Uhm, okay so today we examine trigonometry, matrices, and chemical reactions.',
  'First, sine squared theta plus cosine squared theta equals one, and natural log of x equals y.',
  'You know, for the 2 by 2 transformation, matrix A equals 1 2 next row 3 4.',
  'Also alpha squared plus beta squared equals gamma squared.',
  'Next, consider the combustion of hydrogen: two H two plus O two yields two H two O.',
];

export default function RecorderPanel({
  title,
  subject,
  onTitleChange,
  onSubjectChange,
  rawTranscript,
  onTranscriptChange,
  onGenerateFormattedNote,
  onAiPolish,
  aiEnabled,
  isPolishing,
}) {
  const [status, setStatus] = useState('idle'); // 'idle' | 'recording' | 'paused'
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [interimText, setInterimText] = useState('');
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [deskDimMode, setDeskDimMode] = useState(false);
  const [micError, setMicError] = useState('');
  const [speechSupported, setSpeechSupported] = useState(true);
  const [audioUrl, setAudioUrl] = useState('');
  const [language, setLanguage] = useState('en-US');

  const statusRef = useRef('idle');
  const streamRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const recognitionRef = useRef(null);
  const wakeLockRef = useRef(null);
  const audioCtxRef = useRef(null);
  const stopKeepAliveRef = useRef(() => {});
  const animFrameRef = useRef(null);
  const canvasRef = useRef(null);
  const sessionIdRef = useRef(`rec_${Date.now()}`);
  const transcriptRef = useRef(rawTranscript);

  useEffect(() => {
    transcriptRef.current = rawTranscript;
  }, [rawTranscript]);

  useEffect(() => {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    setSpeechSupported(Boolean(SpeechRec));
  }, []);

  // Timer
  useEffect(() => {
    if (status !== 'recording') return;
    const id = setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [status]);

  // Re-acquire Wake Lock if tab/screen returns to visibility
  useEffect(() => {
    const handleVisibility = async () => {
      if (document.visibilityState === 'visible' && statusRef.current === 'recording') {
        const lock = await requestWakeLock();
        if (lock) {
          wakeLockRef.current = lock;
          setWakeLockActive(true);
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopAllStreams();
    };
  }, []);

  function stopAllStreams() {
    statusRef.current = 'idle';
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    stopKeepAliveRef.current();
    stopKeepAliveRef.current = () => {};
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (wakeLockRef.current) {
      wakeLockRef.current.release().catch(() => {});
      wakeLockRef.current = null;
      setWakeLockActive(false);
    }
  }

  function startWaveformVisualizer(stream, audioCtx) {
    try {
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 128;
      source.connect(analyser);
      const dataArray = new Uint8Array(analyser.frequencyBinCount);

      const draw = () => {
        const canvas = canvasRef.current;
        if (!canvas || statusRef.current === 'idle') return;
        const ctx = canvas.getContext('2d');
        analyser.getByteFrequencyData(dataArray);

        const w = canvas.width;
        const h = canvas.height;
        ctx.clearRect(0, 0, w, h);

        const barCount = 36;
        const barWidth = Math.max(3, (w - barCount * 3) / barCount);
        for (let i = 0; i < barCount; i++) {
          const val = statusRef.current === 'paused' ? 4 : dataArray[i % dataArray.length];
          const barHeight = Math.max(4, (val / 255) * (h - 8));
          const x = i * (barWidth + 3);
          const y = (h - barHeight) / 2;
          ctx.fillStyle = statusRef.current === 'paused' ? '#64748b' : '#6366f1';
          ctx.beginPath();
          ctx.roundRect(x, y, barWidth, barHeight, 3);
          ctx.fill();
        }
        animFrameRef.current = requestAnimationFrame(draw);
      };
      draw();
    } catch {
      // canvas optional
    }
  }

  function startSpeechEngine() {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) return;

    const rec = new SpeechRec();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = language;

    rec.onresult = (event) => {
      let interim = '';
      const finals = [];
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const piece = res[0]?.transcript || '';
        if (res.isFinal) {
          finals.push(piece.trim());
        } else {
          interim += piece;
        }
      }

      if (finals.length > 0) {
        const joined = finals.join(' ').trim();
        const prev = transcriptRef.current.trim();
        const next = prev ? `${prev}\n${joined}` : joined;
        transcriptRef.current = next;
        onTranscriptChange(next);
      }
      setInterimText(interim.trim());
    };

    rec.onerror = (evt) => {
      if (evt.error === 'not-allowed' || evt.error === 'service-not-allowed') {
        setMicError('Microphone or speech recognition permission was denied by the browser.');
      }
    };

    rec.onend = () => {
      if (statusRef.current === 'recording') {
        try {
          rec.start();
        } catch {
          // small retry delay if browser throttled restart
          setTimeout(() => {
            if (statusRef.current === 'recording') {
              try {
                rec.start();
              } catch {
                // ignore
              }
            }
          }, 300);
        }
      }
    };

    recognitionRef.current = rec;
    try {
      rec.start();
    } catch {
      // ignore if already started
    }
  }

  async function handleStartRecording() {
    setMicError('');
    setAudioUrl('');
    audioChunksRef.current = [];
    sessionIdRef.current = `rec_${Date.now()}`;
    await clearAudioChunks(sessionIdRef.current);

    if (!navigator.mediaDevices?.getUserMedia) {
      setMicError('Microphone API requires HTTPS or localhost.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const audioCtx = new AudioCtx();
      audioCtxRef.current = audioCtx;
      stopKeepAliveRef.current = startSilentAudioKeepAlive(audioCtx);

      // Choose supported MediaRecorder mimeType (Safari prefers audio/mp4, Chrome prefers audio/webm)
      const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', ''];
      const mimeType = candidates.find((type) => !type || MediaRecorder.isTypeSupported(type)) || '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (evt) => {
        if (evt.data && evt.data.size > 0) {
          audioChunksRef.current.push(evt.data);
          saveAudioChunk(evt.data, sessionIdRef.current);
        }
      };

      recorder.onstop = () => {
        if (audioChunksRef.current.length > 0) {
          const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
          setAudioUrl(URL.createObjectURL(blob));
        }
      };

      recorder.start(2000); // chunk every 2s for background safety

      const lock = await requestWakeLock();
      if (lock) {
        wakeLockRef.current = lock;
        setWakeLockActive(true);
        lock.addEventListener('release', () => setWakeLockActive(false));
      }

      statusRef.current = 'recording';
      setStatus('recording');
      startWaveformVisualizer(stream, audioCtx);
      startSpeechEngine();

      updateMediaSession({
        title,
        subject,
        isRecording: true,
        onPause: handlePauseToggle,
        onStop: handleStopAndFormat,
      });
    } catch (err) {
      setMicError(err.message || 'Could not access microphone.');
      stopAllStreams();
    }
  }

  function handlePauseToggle() {
    if (statusRef.current === 'recording') {
      statusRef.current = 'paused';
      setStatus('paused');
      if (mediaRecorderRef.current?.state === 'recording') {
        mediaRecorderRef.current.pause();
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.onend = null;
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
      updateMediaSession({ title, subject, isRecording: false });
    } else if (statusRef.current === 'paused') {
      statusRef.current = 'recording';
      setStatus('recording');
      if (mediaRecorderRef.current?.state === 'paused') {
        mediaRecorderRef.current.resume();
      }
      startSpeechEngine();
      updateMediaSession({
        title,
        subject,
        isRecording: true,
        onPause: handlePauseToggle,
        onStop: handleStopAndFormat,
      });
    }
  }

  function handleStopAndFormat() {
    setInterimText('');
    setDeskDimMode(false);
    stopAllStreams();
    setStatus('idle');
    onGenerateFormattedNote(transcriptRef.current, elapsedSeconds);
  }

  function handleRunSampleSimulation() {
    const sample = SAMPLE_LECTURE_SEGMENTS.join('\n');
    const merged = rawTranscript.trim() ? `${rawTranscript.trim()}\n${sample}` : sample;
    onTranscriptChange(merged);
    onGenerateFormattedNote(merged, elapsedSeconds || 45);
  }

  const parsedLiveText = parseSpokenSTEM(rawTranscript);
  const parsedInterim = parseSpokenSTEM(interimText);
  const autoDetected = detectLectureSubject(`${title}\n${rawTranscript}\n${parsedLiveText}`);

  const mins = String(Math.floor(elapsedSeconds / 60)).padStart(2, '0');
  const secs = String(elapsedSeconds % 60).padStart(2, '0');

  return (
    <div className={`recorder-panel ${deskDimMode ? 'desk-dim-active' : ''}`}>
      {deskDimMode && (
        <div className="desk-dim-overlay" onClick={() => setDeskDimMode(false)}>
          <div className="desk-dim-content">
            <div className="pulse-dot" />
            <h2>Recording in Desk Mode</h2>
            <p className="desk-timer">{mins}:{secs}</p>
            <p className="hint-text">Tap anywhere to wake view • Microphone &amp; Wake Lock active</p>
          </div>
        </div>
      )}

      <div className="recorder-top-grid">
        <label className="field">
          <span>Lecture Title</span>
          <input
            type="text"
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            placeholder="e.g., Quantum Mechanics — Wave Equations"
          />
        </label>
        <label className="field">
          <span>Subject</span>
          <select value={subject} onChange={(e) => onSubjectChange(e.target.value)}>
            <option value="Auto">Auto-Detect ({autoDetected.subject})</option>
            <option value="Physics">Physics</option>
            <option value="Chemistry">Chemistry</option>
            <option value="Mathematics">Mathematics</option>
            <option value="Biology">Biology</option>
            <option value="Engineering">Engineering</option>
            <option value="Computer Science">Computer Science</option>
            <option value="General">General</option>
          </select>
        </label>
        <label className="field">
          <span>Speech Language</span>
          <select value={language} onChange={(e) => setLanguage(e.target.value)} disabled={status !== 'idle'}>
            <option value="en-US">English (US)</option>
            <option value="en-GB">English (UK)</option>
            <option value="en-IN">English (India)</option>
          </select>
        </label>
      </div>

      <div className="recorder-control-card">
        <div className="recorder-status-row">
          <div className="rec-badges">
            <span className={`status-pill ${status}`}>
              <span className="dot" />
              {status === 'recording' ? 'Recording Live' : status === 'paused' ? 'Paused' : 'Ready'}
            </span>
            <span className="timer-badge">{mins}:{secs}</span>
            {subject === 'Auto' && autoDetected.subject !== 'General' && (
              <span className="guard-badge" title="Automatically detected from spoken lecture">
                <Sparkles size={13} /> Detected: {autoDetected.subject}
              </span>
            )}
            {wakeLockActive && (
              <span className="guard-badge" title="Screen Wake Lock active">
                <Shield size={13} /> Wake Lock On
              </span>
            )}
          </div>

          <div className="rec-actions">
            {status === 'idle' ? (
              <button type="button" className="btn-record" onClick={handleStartRecording}>
                <Mic size={18} />
                <span>Start Recording</span>
              </button>
            ) : (
              <>
                <button type="button" className="btn-secondary" onClick={handlePauseToggle}>
                  {status === 'recording' ? <Pause size={16} /> : <Play size={16} />}
                  <span>{status === 'recording' ? 'Pause' : 'Resume'}</span>
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setDeskDimMode((v) => !v)}
                  title="Dim screen while keeping microphone active on desk"
                >
                  {deskDimMode ? <Sun size={16} /> : <Moon size={16} />}
                  <span>Desk Dim</span>
                </button>
                <button type="button" className="btn-stop" onClick={handleStopAndFormat}>
                  <Square size={16} />
                  <span>Stop &amp; Format</span>
                </button>
              </>
            )}
          </div>
        </div>

        <div className="waveform-wrap">
          <Volume2 size={16} className="wave-icon" />
          <canvas ref={canvasRef} width={540} height={46} className="waveform-canvas" />
        </div>

        {micError && <div className="alert-error">{micError}</div>}
        {!speechSupported && (
          <div className="alert-info">
            Live browser speech-to-text is unavailable in this browser (Chrome/Safari/Edge support it).
            Audio recording still works, and you can type or paste lecture text below for instant Greek &amp; equation conversion.
          </div>
        )}
      </div>

      <div className="live-panes">
        <div className="pane-card">
          <div className="pane-header">
            <h4><Sparkles size={15} /> Live Converted Notes (Greek, Math &amp; Chemistry)</h4>
            <div className="pane-header-actions">
              <button type="button" className="btn-chip" onClick={handleRunSampleSimulation}>
                <FlaskConical size={14} /> Insert STEM Sample
              </button>
              <button
                type="button"
                className="btn-chip primary"
                onClick={() => onGenerateFormattedNote(rawTranscript, elapsedSeconds)}
              >
                <Sparkles size={14} /> Format Note
              </button>
              {aiEnabled && (
                <button
                  type="button"
                  className="btn-chip"
                  disabled={isPolishing || !rawTranscript.trim()}
                  onClick={onAiPolish}
                >
                  <Wand2 size={14} /> {isPolishing ? 'Polishing...' : 'AI Polish'}
                </button>
              )}
            </div>
          </div>
          <div className="live-stem-output" aria-live="polite">
            {parsedLiveText ? (
              parsedLiveText.split('\n').map((line, i) => <p key={i}>{line}</p>)
            ) : (
              <p className="placeholder-text">
                Speak naturally: e.g. &ldquo;alpha squared plus beta squared equals gamma squared&rdquo;
                or &ldquo;two H two plus O two yields two H two O&rdquo;.
              </p>
            )}
            {parsedInterim && <p className="interim-line">{parsedInterim}</p>}
          </div>
        </div>

        <div className="pane-card">
          <div className="pane-header">
            <h4>Raw Spoken Transcript (Editable)</h4>
            {audioUrl && (
              <a className="btn-chip" href={audioUrl} download={`${title || 'lecture'}-audio.webm`}>
                <Download size={14} /> Save Audio
              </a>
            )}
          </div>
          <textarea
            className="raw-transcript-input"
            value={rawTranscript}
            onChange={(e) => onTranscriptChange(e.target.value)}
            placeholder="Spoken words appear here as your teacher speaks — or type/paste spoken phrases here to convert them..."
            rows={7}
          />
          {audioUrl && (
            <audio controls src={audioUrl} className="audio-playback" />
          )}
        </div>
      </div>
    </div>
  );
}
