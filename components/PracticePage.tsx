"use client";

import { CheckCircle2, Lightbulb, Mic, Play, RotateCcw, Square } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import EmptyState from "@/components/EmptyState";
import TutorialCard from "@/components/TutorialCard";
import { useSessionToken } from "@/components/useSessionToken";
import { haptic } from "@/lib/haptics";
import { generalPracticeLists } from "@/lib/practice";
import type { PracticeAttempt, WordList } from "@/lib/types";

type PracticeData = {
  assignedLists: WordList[];
  generalLists: WordList[];
};

type ActiveList = WordList | (typeof generalPracticeLists)[number];
type UsageSummary = {
  translator: { used: number; limit: number; remaining: number; tokens: number };
  practice: { used: number; limit: number; remaining: number; tokens: number };
};

export default function PracticePage() {
  const token = useSessionToken();
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const [data, setData] = useState<PracticeData>({ assignedLists: [], generalLists: [] });
  const [activeList, setActiveList] = useState<ActiveList>(generalPracticeLists[0]);
  const [index, setIndex] = useState(0);
  const [recording, setRecording] = useState(false);
  const [loading, setLoading] = useState(false);
  const [attempt, setAttempt] = useState<PracticeAttempt | null>(null);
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
    if (!token) return;
    fetch("/api/practice/lists", { headers: { Authorization: `Bearer ${token}` } })
      .then((response) => response.json())
      .then((json) => {
        setData(json);
        if (json.assignedLists?.[0]) setActiveList(json.assignedLists[0]);
      })
      .catch(() => undefined);
    void loadUsage();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const target = activeList.items[index] ?? activeList.items[0];
  const visibleGeneralLists = useMemo(() => {
    const seen = new Set<string>();
    const uniqueDatabaseLists = data.generalLists
      .filter((list) => {
        const key = normalizeListName(list.name);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .map((list) => ({ list, key: `db-${list.id}` }));

    const fallbackLists = generalPracticeLists
      .filter((fallback) => {
        const key = normalizeListName(fallback.name);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .map((list, listIndex) => ({ list, key: `built-in-${normalizeListName(list.name)}-${listIndex}` }));

    return [...uniqueDatabaseLists, ...fallbackLists];
  }, [data.generalLists]);

  useEffect(() => {
    setAttempt(null);
    setError("");
  }, [activeList.name, index]);

  function selectList(list: ActiveList) {
    haptic(8);
    setActiveList(list);
    setIndex(0);
    setAttempt(null);
  }

  function speakTarget() {
    haptic(8);
    const utterance = new SpeechSynthesisUtterance(target);
    utterance.rate = 0.82;
    utterance.pitch = 1;
    window.speechSynthesis.speak(utterance);
  }

  async function startRecording() {
    haptic(18);
    setError("");
    if (usage?.practice.remaining === 0) {
      setError("Daily practice limit reached. Try again tomorrow.");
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
        void submitAttempt(new Blob(chunksRef.current, { type: "audio/webm" }));
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch (err) {
      const denied = err instanceof DOMException && (err.name === "NotAllowedError" || err.name === "SecurityError");
      setError(
        denied
          ? "Microphone permission was denied. Allow microphone access for localhost in the browser, then record again."
          : "Unable to start the microphone. Check that a microphone is connected and available.",
      );
    }
  }

  function stopRecording() {
    haptic([8, 24, 8]);
    recorderRef.current?.stop();
    setRecording(false);
  }

  async function submitAttempt(audio: Blob) {
    if (!token) return;
    setLoading(true);
    setError("");
    const form = new FormData();
    form.append("audio", audio, "practice.webm");
    form.append("target", target);
    form.append("difficulty", activeList.difficulty);
    form.append("mode", activeList.mode);
    if ("id" in activeList) form.append("wordListId", activeList.id);
    form.append("listName", activeList.name);
    try {
      const response = await fetch("/api/practice/attempt", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      if (!response.ok) throw new Error(await response.text());
      const json = (await response.json()) as { attempt: PracticeAttempt };
      setAttempt(json.attempt);
      await loadUsage();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to score practice attempt.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <div className="topbar">
        <div>
          <h1 className="page-heading">Word Practice</h1>
          <p className="subtitle">Listen, repeat, and build clearer speech with real scoring.</p>
        </div>
        <TutorialCard page="practice" />
      </div>

      <h2 className="section-title">Assigned practice</h2>
      <section className="grid" data-tour="practice-assigned">
        {data.assignedLists.length ? (
          <div className="grid two">
            {data.assignedLists.map((list) => (
              <button className="secondary" key={list.id} onClick={() => selectList(list)}>
                {list.name}
              </button>
            ))}
          </div>
        ) : (
          <EmptyState icon={Lightbulb} title="No assigned practice yet" body="When your therapist assigns words or sentences, they will appear here." />
        )}
      </section>

      {usage ? (
        <section className="card usage-card">
          <div className="row" style={{ justifyContent: "space-between" }}>
            <strong>Daily practice usage</strong>
            <span className="pill">{usage.practice.remaining} left</span>
          </div>
          <div className="progress"><span style={{ width: `${(usage.practice.used / usage.practice.limit) * 100}%` }} /></div>
          <p className="subtitle" style={{ margin: "8px 0 0" }}>
            {usage.practice.used} of {usage.practice.limit} practice attempts used today.
          </p>
        </section>
      ) : null}

      <h2 className="section-title">General practice</h2>
      <section className="grid two" data-tour="practice-general">
        {visibleGeneralLists.map(({ list, key }) => (
          <button className="secondary" key={key} onClick={() => selectList(list)}>
            {list.name}
          </button>
        ))}
      </section>

      <section className="card" style={{ marginTop: 18 }}>
        <div className="row" style={{ justifyContent: "space-between" }}>
          <div>
            <span className="pill">{activeList.difficulty}</span>
            <h2 className="output-text">{target}</h2>
          </div>
          <button className="secondary" onClick={speakTarget} title="Play target" data-tour="practice-listen">
            <Play size={18} />
            Listen
          </button>
        </div>
        <p className="subtitle">Keep your mouth relaxed, begin slowly, then repeat once with steady rhythm.</p>
        <div className="mic-zone">
          <button
            className={`mic-button ${recording ? "recording" : ""}`}
            onClick={recording ? stopRecording : startRecording}
            disabled={loading || !token || usage?.practice.remaining === 0}
            title={recording ? "Stop recording" : "Start practice recording"}
            data-tour="practice-mic"
          >
            {recording ? <Square size={42} /> : <Mic size={50} />}
          </button>
          <strong>{recording ? "Listening..." : loading ? "Scoring..." : "Record attempt"}</strong>
        </div>
        {error ? <div className="error">{error}</div> : null}
        {attempt ? (
          <div className="grid">
            <section className={`practice-result ${attempt.passed ? "passed" : "retry"}`}>
              <div className="row" style={{ justifyContent: "space-between" }}>
                <div className="row">
                  <CheckCircle2 size={20} />
                  <strong>{attempt.passed ? "Clear match" : "Keep practicing"}</strong>
                </div>
                <strong>{Math.round(attempt.confidence_score * 100)}%</strong>
              </div>
              <div className="progress"><span style={{ width: `${Math.round(attempt.confidence_score * 100)}%` }} /></div>
              <p className="subtitle" style={{ margin: "10px 0 0" }}>Heard: {attempt.transcript}</p>
              <div className="score-grid">
                <div>
                  <span className="muted">Text match</span>
                  <strong>{Math.round(attempt.transcript_match_score * 100)}%</strong>
                </div>
                <div>
                  <span className="muted">Sound match</span>
                  <strong>{Math.round(attempt.phoneme_similarity_score * 100)}%</strong>
                </div>
              </div>
              {attempt.phoneme_diff?.length ? (
                <div className="phoneme-diff">
                  {attempt.phoneme_diff.slice(0, 4).map((item) => (
                    <span className="sound-chip" key={`${item.position}-${item.expected}-${item.detected}`}>
                      {describeSoundDiff(item.expected, item.detected)}
                    </span>
                  ))}
                </div>
              ) : null}
            </section>
            {attempt.suggestions.length ? (
              <section className="coaching-list">
                <div className="row">
                  <Lightbulb size={18} />
                  <strong>Coaching tips</strong>
                </div>
                {attempt.suggestions.map((tip, tipIndex) => (
                  <p className="coaching-tip" key={`${tip}-${tipIndex}`}>{tip}</p>
                ))}
              </section>
            ) : null}
            <div className="row">
              <button className="secondary" onClick={() => setIndex((index + 1) % activeList.items.length)}>
                Next item
              </button>
              <button className="ghost" onClick={() => setAttempt(null)}>
                <RotateCcw size={17} />
                Try again
              </button>
            </div>
          </div>
        ) : null}
      </section>
    </>
  );
}

function normalizeListName(name: string) {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

const soundLabels: Record<string, string> = {
  AA: "open o",
  AE: "short a",
  AH: "soft uh",
  EH: "short e",
  IH: "short i",
  IY: "long ee",
  UW: "oo",
  UH: "short oo",
  OW: "oh",
  AW: "ow",
  AY: "eye",
  EY: "ay",
  OY: "oy",
  B: "b",
  CH: "ch",
  D: "d",
  F: "f",
  G: "g",
  JH: "j",
  K: "k",
  L: "l",
  M: "m",
  N: "n",
  NG: "ng",
  P: "p",
  R: "r",
  S: "s",
  SH: "sh",
  T: "t",
  TH: "th",
  V: "v",
  W: "w",
  Y: "y",
  Z: "z",
  ZH: "zh",
  "-": "missing",
};

function describeSoundDiff(expected: string, detected: string) {
  const expectedLabel = soundLabels[expected] ?? expected.toLowerCase();
  const detectedLabel = soundLabels[detected] ?? detected.toLowerCase();
  if (detected === "-") return `Try adding the ${expectedLabel} sound`;
  if (expected === "-") return `Extra ${detectedLabel} sound`;
  return `Aim for ${expectedLabel}, heard ${detectedLabel}`;
}
