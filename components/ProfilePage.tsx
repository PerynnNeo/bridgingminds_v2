"use client";

import { BarChart3, History, TrendingUp } from "lucide-react";
import { useEffect, useState } from "react";
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import EmptyState from "@/components/EmptyState";
import QuickStartModal from "@/components/QuickStartModal";
import TutorialCard from "@/components/TutorialCard";
import { useSessionToken } from "@/components/useSessionToken";
import type { DashboardData } from "@/lib/types";

export default function ProfilePage() {
  const token = useSessionToken();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) return;
    fetch("/api/dashboard", { headers: { Authorization: `Bearer ${token}` } })
      .then(async (response) => {
        if (!response.ok) throw new Error(await response.text());
        return response.json();
      })
      .then((json) => setData(json.dashboard))
      .catch((err: Error) => setError(err.message));
  }, [token]);

  if (error) return <div className="error">{error}</div>;
  if (!data) {
    return (
      <div className="loading-stack" aria-label="Loading your progress">
        <div className="loading-line" />
        <div className="loading-line" style={{ width: "72%" }} />
        <div className="loading-line" style={{ width: "48%" }} />
      </div>
    );
  }

  return (
    <>
      <QuickStartModal />
      <div className="topbar">
        <div data-tour="profile-header">
          <h1 className="page-heading">Hi, {data.profile.full_name || data.profile.email}</h1>
          <p className="subtitle">
            {data.therapist ? `Connected to ${data.therapist.full_name || data.therapist.email}` : "Your personal progress space is ready."}
          </p>
        </div>
        <TutorialCard
          page="profile"
          autoStartKey="bridgingminds:first-run"
          completionKey="bridgingminds:onboarding:profile"
        />
      </div>

      <section className="grid three" data-tour="profile-metrics">
        <div className="card metric">
          <span className="muted">Translator today</span>
          <strong>{data.translator.todayCount}</strong>
        </div>
        <div className="card metric">
          <span className="muted">Translator this week</span>
          <strong>{data.translator.weekCount}</strong>
        </div>
        <div className="card metric">
          <span className="muted">Practice accuracy</span>
          <strong>{Math.round(data.practice.accuracyRate * 100)}%</strong>
        </div>
      </section>

      <h2 className="section-title">Daily API usage</h2>
      <section className="grid two">
        <div className="card metric">
          <span className="muted">Translator remaining</span>
          <strong>{data.usage.translator.remaining}</strong>
          <small className="muted">{data.usage.translator.used} of {data.usage.translator.limit} used today</small>
          <div className="progress"><span style={{ width: `${(data.usage.translator.used / data.usage.translator.limit) * 100}%` }} /></div>
        </div>
        <div className="card metric">
          <span className="muted">Practice remaining</span>
          <strong>{data.usage.practice.remaining}</strong>
          <small className="muted">{data.usage.practice.used} of {data.usage.practice.limit} used today</small>
          <div className="progress"><span style={{ width: `${(data.usage.practice.used / data.usage.practice.limit) * 100}%` }} /></div>
        </div>
      </section>

      <h2 className="section-title">Fluency trend</h2>
      <section className="card" style={{ height: 230 }} data-tour="profile-trend">
        {data.translator.trend.length ? (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data.translator.trend}>
              <XAxis dataKey="date" tickLine={false} axisLine={false} />
              <YAxis tickFormatter={(value) => `${Math.round(Number(value) * 100)}%`} tickLine={false} axisLine={false} domain={[0, 1]} />
              <Tooltip formatter={(value) => `${Math.round(Number(value) * 100)}%`} />
              <Line type="monotone" dataKey="score" stroke="#5d9d72" strokeWidth={3} dot={{ r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <EmptyState icon={BarChart3} title="No trend yet" body="Your fluency chart will appear after translator sessions." />
        )}
      </section>

      <section className="grid two" style={{ marginTop: 14 }}>
        <div className="card">
          <h2 className="section-title" style={{ marginTop: 0 }}>Filler words</h2>
          {data.translator.fillerWords.length ? (
            <div className="grid">
              {data.translator.fillerWords.map((item) => (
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
            <EmptyState icon={TrendingUp} title="No patterns yet" body="Filler word insights appear after a few translated sessions." />
          )}
        </div>
        <div className="card">
          <h2 className="section-title" style={{ marginTop: 0 }}>Practice momentum</h2>
          <p className="pill"><TrendingUp size={15} /> {data.practice.streak} day streak</p>
          <h3 className="section-title">Top improved words</h3>
          {data.practice.topImprovedWords.length ? (
            data.practice.topImprovedWords.map((word) => (
              <p key={word.word} className="subtitle">{word.word}: +{Math.round(word.improvement * 100)}%</p>
            ))
          ) : (
            <EmptyState icon={TrendingUp} title="No improvement trend yet" body="Repeated practice attempts will reveal your strongest gains." />
          )}
        </div>
      </section>

      <h2 className="section-title">Session history</h2>
      <section className="card">
        {data.translator.history.length ? (
          data.translator.history.map((session) => (
            <article className="history-item" key={session.id}>
              <span className="muted">{new Date(session.created_at).toLocaleString()}</span>
              <strong>{session.rephrased_text}</strong>
              <small className="muted">Raw: {session.raw_transcript}</small>
              {session.audio_storage_path ? (
                <audio controls src={session.audio_storage_path} />
              ) : (
                <span className="muted">No audio replay stored.</span>
              )}
            </article>
          ))
        ) : (
          <EmptyState icon={History} title="No sessions yet" body="Your translated sessions and audio replay links will appear here." />
        )}
      </section>
    </>
  );
}
