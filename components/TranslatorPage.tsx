"use client";

import { Check, Mic, Play, Square, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import TutorialCard from "@/components/TutorialCard";
import { useSessionToken } from "@/components/useSessionToken";
import { haptic } from "@/lib/haptics";

type TranslatorResult = {
  sessionId: string;
  rawTranscript: string;
  rephrasedText: string;
  audioUrl: string | null;
  fluencyScore: number;
  flaggedWords: string[];
};

type UsageSummary = {
  translator: { used: number; limit: number; remaining: number; tokens: number };
  practice: { used: number; limit: number; remaining: number; tokens: number };
};

export default function TranslatorPage() {
  const token = useSessionToken();
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const [recording, setRecording] = useState(false);
  const [loading, setLoading] = useState(false);
  const [context, setContext] = useState("general");
  const [result, setResult] = useState<TranslatorResult | null>(null);
  const [feedback, setFeedback] = useState<"correct" | "wrong" | null>(null);
  const [correction, setCorrection] = useState("");
  const [error, setError] = useState("");
  const [usage, setUsage] = useState<UsageSummary | null>(null);

  async function loadUsage() {
    if (!token) return;
    const response = await fetch("/api/usage", { headers: { Authorization: `Bearer ${token}` } });
    if (response.ok) {
      const json = (await response.json()) as { usage: UsageSummary };
      setUsage(json.usage);
    }
  }

  useEffect(() => {
    void loadUsage();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  async function startRecording() {
    haptic(18);
    setError("");
    if (usage?.translator.remaining === 0) {
      setError("Daily translator limit reached. Try again tomorrow.");
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Microphone recording is not available in this browser.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => chunksRef.current.push(event.data);
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        void submitAudio(new Blob(chunksRef.current, { type: "audio/webm" }));
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch (err) {
      const denied = err instanceof DOMException && (err.name === "NotAllowedError" || err.name === "SecurityError");
      setError(
        denied
          ? "Microphone permission was denied. Allow microphone access for localhost in the browser, then tap the microphone again."
          : "Unable to start the microphone. Check that a microphone is connected and available.",
      );
    }
  }

  function stopRecording() {
    haptic([8, 24, 8]);
    recorderRef.current?.stop();
    setRecording(false);
  }

  async function submitAudio(audio: Blob) {
    if (!token) return;
    setLoading(true);
    setFeedback(null);
    const form = new FormData();
    form.append("audio", audio, "speech.webm");
    form.append("context", context);
    try {
      const response = await fetch("/api/translator", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      if (!response.ok) throw new Error(await response.text());
      const json = (await response.json()) as { result: TranslatorResult };
      setResult(json.result);
      await loadUsage();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to translate speech.");
    } finally {
      setLoading(false);
    }
  }

  async function sendFeedback(label: "correct" | "wrong") {
    haptic(label === "correct" ? 10 : [8, 18, 8]);
    setFeedback(label);
    if (!token || !result) return;
    await fetch("/api/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ sessionId: result.sessionId, label, userCorrection: label === "wrong" ? correction : null }),
    });
  }

  return (
    <>
      <div className="topbar">
        <div>
          <h1 className="page-heading">Translator</h1>
          <p className="subtitle">Speak naturally and receive a clearer sentence with expressive voice output.</p>
        </div>
        <TutorialCard page="translator" />
      </div>

      <label className="field" data-tour="translator-context">
        Conversation context
        <select className="select" value={context} onChange={(event) => setContext(event.target.value)}>
          <option value="general">General</option>
          <option value="casual">Casual</option>
          <option value="workplace">Workplace</option>
          <option value="medical">Medical</option>
          <option value="classroom">Classroom</option>
        </select>
      </label>

      {usage ? (
        <section className="card usage-card">
          <div className="row" style={{ justifyContent: "space-between" }}>
            <strong>Daily translator usage</strong>
            <span className="pill">{usage.translator.remaining} left</span>
          </div>
          <div className="progress"><span style={{ width: `${(usage.translator.used / usage.translator.limit) * 100}%` }} /></div>
          <p className="subtitle" style={{ margin: "8px 0 0" }}>
            {usage.translator.used} of {usage.translator.limit} translator sessions used today.
          </p>
        </section>
      ) : null}

      <section className="mic-zone">
        <button
          className={`mic-button ${recording ? "recording" : ""}`}
          onClick={recording ? stopRecording : startRecording}
          disabled={loading || !token || usage?.translator.remaining === 0}
          title={recording ? "Stop recording" : "Start recording"}
          data-tour="translator-mic"
        >
          {recording ? <Square size={44} /> : <Mic size={52} />}
        </button>
        <strong>{recording ? "Listening..." : loading ? "Clarifying your speech..." : "Tap to speak"}</strong>
      </section>

      {error ? <div className="error">{error}</div> : null}

      {result ? (
        <section className="card" data-tour="translator-result">
          <span className="pill">{Math.round(result.fluencyScore * 100)}% fluency</span>
          <p className="output-text">{result.rephrasedText}</p>
          <p className="subtitle">Raw transcript: {result.rawTranscript}</p>
          <div className="row">
            {result.audioUrl ? (
              <audio controls src={result.audioUrl} />
            ) : (
              <button className="secondary" disabled><Play size={18} /> Audio unavailable</button>
            )}
          </div>
          <p className="ai-disclosure">Voice output is AI-generated.</p>
          <div className="row" style={{ marginTop: 16 }}>
            <button className="secondary" onClick={() => sendFeedback("correct")}>
              <Check size={18} />
              Correct
            </button>
            <button className="danger" onClick={() => setFeedback("wrong")}>
              <X size={18} />
              Wrong
            </button>
          </div>
          {feedback === "wrong" ? (
            <div className="grid" style={{ marginTop: 14 }}>
              <label className="field">
                What did you mean to say?
                <textarea className="textarea" value={correction} onChange={(event) => setCorrection(event.target.value)} />
              </label>
              <button className="primary" onClick={() => sendFeedback("wrong")}>Submit correction</button>
            </div>
          ) : null}
        </section>
      ) : (
        <section className="card" data-tour="translator-result">
          <span className="pill">Ready</span>
          <p className="subtitle" style={{ marginBottom: 0 }}>
            Your clarified sentence, voice playback, and feedback controls will appear here after recording.
          </p>
        </section>
      )}
    </>
  );
}
