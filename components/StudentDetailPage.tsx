"use client";

import { ArrowLeft, ClipboardList, MessageSquareText, TrendingUp } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useSessionToken } from "@/components/useSessionToken";
import type { PracticeAttempt, Profile, TranslatorFeedback, TranslatorSession, WordList } from "@/lib/types";

type StudentDetail = {
  student: Profile;
  summary: {
    translatorSessions: number;
    practiceAttempts: number;
    avgFluency: number;
    practiceAccuracy: number;
  };
  translator: {
    trend: Array<{ date: string; score: number }>;
    fillerWords: Array<{ word: string; count: number }>;
    sessions: TranslatorSession[];
  };
  practice: {
    attempts: PracticeAttempt[];
    topImprovedWords: Array<{ word: string; improvement: number }>;
    assignedLists: WordList[];
  };
  feedback: TranslatorFeedback[];
};

export default function StudentDetailPage({ studentId }: { studentId: string }) {
  const token = useSessionToken();
  const [detail, setDetail] = useState<StudentDetail | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) return;
    fetch(`/api/therapist/student/${studentId}`, { headers: { Authorization: `Bearer ${token}` } })
      .then(async (response) => {
        if (!response.ok) throw new Error(await response.text());
        return response.json();
      })
      .then((json) => setDetail(json.studentDetail))
      .catch((err: Error) => setError(err.message));
  }, [studentId, token]);

  if (error) return <div className="error">{error}</div>;
  if (!detail) {
    return (
      <div className="loading-stack" aria-label="Loading student detail">
        <div className="loading-line" />
        <div className="loading-line" style={{ width: "70%" }} />
        <div className="loading-line" style={{ width: "46%" }} />
      </div>
    );
  }

  return (
    <>
      <div className="topbar">
        <div>
          <Link href="/therapist/students" className="ghost" style={{ marginLeft: -12, marginBottom: 8 }}>
            <ArrowLeft size={18} />
            Students
          </Link>
          <h1 className="page-heading">{detail.student.full_name || detail.student.email}</h1>
          <p className="subtitle">{detail.student.email}</p>
        </div>
        <span className="pill"><TrendingUp size={15} /> Student detail</span>
      </div>

      <section className="grid four detail-metrics">
        <div className="card metric">
          <span className="muted">Translator sessions</span>
          <strong>{detail.summary.translatorSessions}</strong>
        </div>
        <div className="card metric">
          <span className="muted">Practice attempts</span>
          <strong>{detail.summary.practiceAttempts}</strong>
        </div>
        <div className="card metric">
          <span className="muted">Avg fluency</span>
          <strong>{Math.round(detail.summary.avgFluency * 100)}%</strong>
        </div>
        <div className="card metric">
          <span className="muted">Practice accuracy</span>
          <strong>{Math.round(detail.summary.practiceAccuracy * 100)}%</strong>
        </div>
      </section>

      <section className="grid two" style={{ marginTop: 16 }}>
        <div className="card" style={{ height: 250 }}>
          <h2 className="section-title" style={{ marginTop: 0 }}>Fluency trend</h2>
          {detail.translator.trend.length ? (
            <ResponsiveContainer width="100%" height="78%">
              <LineChart data={detail.translator.trend}>
                <XAxis dataKey="date" tickLine={false} axisLine={false} />
                <YAxis tickFormatter={(value) => `${Math.round(Number(value) * 100)}%`} tickLine={false} axisLine={false} domain={[0, 1]} />
                <Tooltip formatter={(value) => `${Math.round(Number(value) * 100)}%`} />
                <Line type="monotone" dataKey="score" stroke="#5d9d72" strokeWidth={3} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <p className="subtitle">No translator trend yet.</p>
          )}
        </div>

        <div className="card">
          <h2 className="section-title" style={{ marginTop: 0 }}>Filler words</h2>
          {detail.translator.fillerWords.length ? (
            <div className="grid">
              {detail.translator.fillerWords.map((item) => (
                <div key={item.word}>
                  <div className="row" style={{ justifyContent: "space-between" }}>
                    <span>{item.word}</span>
                    <strong>{item.count}</strong>
                  </div>
                  <div className="progress"><span style={{ width: `${Math.min(100, item.count * 18)}%` }} /></div>
                </div>
              ))}
            </div>
          ) : (
            <p className="subtitle">No filler word patterns yet.</p>
          )}
        </div>
      </section>

      <section className="grid two" style={{ marginTop: 16 }}>
        <div className="card">
          <h2 className="section-title" style={{ marginTop: 0 }}>Assigned lists</h2>
          {detail.practice.assignedLists.length ? (
            detail.practice.assignedLists.map((list) => (
              <article className="history-item" key={list.id}>
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <strong>{list.name}</strong>
                  <span className="pill">{list.difficulty}</span>
                </div>
                <p className="subtitle" style={{ margin: 0 }}>{list.items.join(", ")}</p>
              </article>
            ))
          ) : (
            <p className="subtitle">No assigned practice lists yet.</p>
          )}
        </div>

        <div className="card">
          <h2 className="section-title" style={{ marginTop: 0 }}>Top improved words</h2>
          {detail.practice.topImprovedWords.length ? (
            detail.practice.topImprovedWords.map((item) => (
              <p className="tutorial" key={item.word}>{item.word}: +{Math.round(item.improvement * 100)}%</p>
            ))
          ) : (
            <p className="subtitle">Improvement appears after repeated attempts.</p>
          )}
        </div>
      </section>

      <h2 className="section-title">Recent practice attempts</h2>
      <section className="grid">
        {detail.practice.attempts.slice(0, 8).map((attempt) => (
          <article className="card" key={attempt.id}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <div className="row">
                <ClipboardList size={18} />
                <strong>{attempt.target_item}</strong>
              </div>
              <span className="pill">{Math.round(attempt.confidence_score * 100)}%</span>
            </div>
            <p className="subtitle" style={{ margin: "8px 0 0" }}>Heard: {attempt.transcript}</p>
            <p className="subtitle" style={{ margin: "4px 0 0" }}>{new Date(attempt.created_at).toLocaleString()}</p>
          </article>
        ))}
        {!detail.practice.attempts.length ? <p className="subtitle">No practice attempts yet.</p> : null}
      </section>

      <h2 className="section-title">Translator session history</h2>
      <section className="grid">
        {detail.translator.sessions.slice(0, 8).map((session) => (
          <article className="card" key={session.id}>
            <span className="pill">{Math.round((session.fluency_score ?? 0) * 100)}% fluency</span>
            <p className="subtitle" style={{ margin: "10px 0 4px" }}>Raw: {session.raw_transcript}</p>
            <strong>{session.rephrased_text}</strong>
            <p className="subtitle" style={{ margin: "8px 0 0" }}>{new Date(session.created_at).toLocaleString()}</p>
          </article>
        ))}
        {!detail.translator.sessions.length ? <p className="subtitle">No translator sessions yet.</p> : null}
      </section>

      <h2 className="section-title">Recent feedback</h2>
      <section className="grid">
        {detail.feedback.slice(0, 8).map((feedback) => (
          <article className="card" key={feedback.id}>
            <div className="row">
              <MessageSquareText size={18} />
              <span className="pill">{feedback.label}</span>
            </div>
            <p className="subtitle" style={{ margin: "10px 0 4px" }}>Model output: {feedback.rephrased_text}</p>
            {feedback.user_correction ? <strong>Correction: {feedback.user_correction}</strong> : null}
            <p className="subtitle" style={{ margin: "8px 0 0" }}>{new Date(feedback.created_at).toLocaleString()}</p>
          </article>
        ))}
        {!detail.feedback.length ? <p className="subtitle">No feedback submitted yet.</p> : null}
      </section>
    </>
  );
}
