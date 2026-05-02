"use client";

import { ClipboardPlus, UserPlus, Users } from "lucide-react";
import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { useSessionToken } from "@/components/useSessionToken";
import { haptic } from "@/lib/haptics";
import type { Difficulty, PracticeMode } from "@/lib/types";
import type { TherapistDashboardData } from "@/lib/types";

type TherapistView = "dashboard" | "students" | "assign";

export default function TherapistPage({ view = "dashboard" }: { view?: TherapistView }) {
  const token = useSessionToken();
  const [data, setData] = useState<TherapistDashboardData | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [studentEmail, setStudentEmail] = useState("");
  const [assigningStudent, setAssigningStudent] = useState(false);
  const [selectedPatientId, setSelectedPatientId] = useState("");
  const [listName, setListName] = useState("");
  const [mode, setMode] = useState<PracticeMode>("word");
  const [difficulty, setDifficulty] = useState<Difficulty>("beginner");
  const [items, setItems] = useState("");
  const [assigningPractice, setAssigningPractice] = useState(false);

  async function loadDashboard() {
    if (!token) return;
    await fetch("/api/therapist/dashboard", { headers: { Authorization: `Bearer ${token}` } })
      .then(async (response) => {
        if (!response.ok) throw new Error(await response.text());
        return response.json();
      })
      .then((json) => setData(json.dashboard))
      .catch((err: Error) => setError(err.message));
  }

  useEffect(() => {
    void loadDashboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  async function assignStudent(event: FormEvent) {
    event.preventDefault();
    haptic(10);
    if (!token) return;
    setError("");
    setMessage("");
    setAssigningStudent(true);
    try {
      const response = await fetch("/api/therapist/assign-patient", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ email: studentEmail }),
      });
      if (!response.ok) throw new Error(await response.text());
      setStudentEmail("");
      setMessage("Student assigned successfully.");
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to assign student.");
    } finally {
      setAssigningStudent(false);
    }
  }

  async function assignPractice(event: FormEvent) {
    event.preventDefault();
    haptic(10);
    if (!token) return;
    setError("");
    setMessage("");
    setAssigningPractice(true);
    try {
      const response = await fetch("/api/therapist/assign-practice", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ patientId: selectedPatientId, name: listName, mode, difficulty, items }),
      });
      if (!response.ok) throw new Error(await response.text());
      setListName("");
      setItems("");
      setMessage("Practice assigned successfully.");
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to assign practice.");
    } finally {
      setAssigningPractice(false);
    }
  }

  if (!data) {
    return (
      <div className="loading-stack" aria-label="Loading therapist dashboard">
        <div className="loading-line" />
        <div className="loading-line" style={{ width: "74%" }} />
        <div className="loading-line" style={{ width: "52%" }} />
      </div>
    );
  }

  const totalSessions = data.patients.reduce((sum, patient) => sum + patient.translator_sessions_count, 0);
  const totalDailyCalls = data.patients.reduce((sum, patient) => sum + patient.daily_api_calls, 0);
  const totalDailyTokens = data.patients.reduce((sum, patient) => sum + patient.daily_tokens_used, 0);
  const avgFluency = data.patients.length
    ? data.patients.reduce((sum, patient) => sum + patient.avg_fluency_score, 0) / data.patients.length
    : 0;
  const avgPractice = data.patients.length
    ? data.patients.reduce((sum, patient) => sum + patient.practice_accuracy_rate, 0) / data.patients.length
    : 0;

  return (
    <>
      <div className="topbar">
        <div>
          <h1 className="page-heading">
            {view === "dashboard" ? "Therapist Dashboard" : view === "students" ? "Students" : "Assign Practice"}
          </h1>
          <p className="subtitle">
            {view === "dashboard"
              ? "Monitor communication progress from real session data."
              : view === "students"
                ? "Link students by email and review their progress."
                : "Create therapist-assigned word or sentence practice."}
          </p>
        </div>
        <span className="pill"><Users size={15} /> {data.patients.length} patients</span>
      </div>

      {error ? <div className="error" style={{ marginBottom: 14 }}>{error}</div> : null}
      {message ? <div className="tutorial" style={{ marginBottom: 14 }}>{message}</div> : null}

      {view === "dashboard" ? (
        <>
          <section className="grid three" style={{ marginBottom: 18 }}>
            <div className="card metric">
              <span className="muted">Assigned students</span>
              <strong>{data.patients.length}</strong>
            </div>
            <div className="card metric">
              <span className="muted">Translator sessions</span>
              <strong>{totalSessions}</strong>
            </div>
            <div className="card metric">
              <span className="muted">Avg fluency</span>
              <strong>{Math.round(avgFluency * 100)}%</strong>
            </div>
          </section>
          <section className="grid two" style={{ marginBottom: 18 }}>
            <div className="card metric">
              <span className="muted">Patient API calls today</span>
              <strong>{totalDailyCalls}</strong>
            </div>
            <div className="card metric">
              <span className="muted">Patient tokens today</span>
              <strong>{totalDailyTokens}</strong>
            </div>
          </section>
          <section className="grid two" style={{ marginBottom: 18 }}>
            <a className="card action-card" href="/therapist/students">
              <UserPlus size={24} />
              <div>
                <strong>Manage students</strong>
                <p className="subtitle" style={{ margin: "4px 0 0" }}>Assign students by email and review activity.</p>
              </div>
            </a>
            <a className="card action-card" href="/therapist/assign">
              <ClipboardPlus size={24} />
              <div>
                <strong>Assign practice</strong>
                <p className="subtitle" style={{ margin: "4px 0 0" }}>Create word or sentence lists for a student.</p>
              </div>
            </a>
          </section>
          {renderPatientList(data)}
        </>
      ) : null}

      {view === "students" ? (
        <form className="card form" onSubmit={assignStudent}>
          <h2 className="section-title" style={{ marginTop: 0 }}>Assign student</h2>
          <p className="subtitle" style={{ margin: 0 }}>Enter the email address the student used to create their account.</p>
          <label className="field">
            Student email
            <input
              className="input"
              type="email"
              value={studentEmail}
              onChange={(event) => setStudentEmail(event.target.value)}
              placeholder="student@example.com"
              required
            />
          </label>
          <button className="primary" disabled={assigningStudent}>
            {assigningStudent ? "Assigning..." : "Assign student"}
          </button>
        </form>
      ) : null}

      {view === "assign" ? (
        <form className="card form" onSubmit={assignPractice}>
          <h2 className="section-title" style={{ marginTop: 0 }}>Assign practice</h2>
          <label className="field">
            Student
            <select
              className="select"
              value={selectedPatientId}
              onChange={(event) => setSelectedPatientId(event.target.value)}
              required
            >
              <option value="">Select a student</option>
              {data.patients.map((patient) => (
                <option key={patient.id} value={patient.id}>
                  {patient.full_name || patient.email}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            List name
            <input className="input" value={listName} onChange={(event) => setListName(event.target.value)} placeholder="Workplace phrases" required />
          </label>
          <div className="grid two">
            <label className="field">
              Mode
              <select className="select" value={mode} onChange={(event) => setMode(event.target.value as PracticeMode)}>
                <option value="word">Words</option>
                <option value="sentence">Sentences</option>
              </select>
            </label>
            <label className="field">
              Difficulty
              <select className="select" value={difficulty} onChange={(event) => setDifficulty(event.target.value as Difficulty)}>
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </label>
          </div>
          <label className="field">
            Practice items
            <textarea
              className="textarea"
              value={items}
              onChange={(event) => setItems(event.target.value)}
              placeholder={"hello\nI need a moment please\nCould you repeat that"}
              required
            />
          </label>
          <button className="primary" disabled={assigningPractice || !data.patients.length}>
            {assigningPractice ? "Assigning..." : "Assign practice"}
          </button>
        </form>
      ) : null}

      {view === "students" ? renderPatientList(data) : null}
    </>
  );
}

function renderPatientList(data: TherapistDashboardData) {
  return (
    <section className="grid">
      {data.patients.map((patient) => (
        <Link className="card patient-card" key={patient.id} href={`/therapist/students/${patient.id}`}>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <div>
              <strong>{patient.full_name || patient.email}</strong>
              <p className="subtitle" style={{ margin: "4px 0 0" }}>
                Last session: {patient.last_session_at ? new Date(patient.last_session_at).toLocaleString() : "No sessions yet"}
              </p>
            </div>
            <span className="pill">{patient.translator_sessions_count} translator sessions</span>
          </div>
            <div className="grid three" style={{ marginTop: 16 }}>
            <div className="metric">
              <span className="muted">Avg fluency</span>
              <strong>{Math.round(patient.avg_fluency_score * 100)}%</strong>
            </div>
            <div className="metric">
              <span className="muted">Practice accuracy</span>
              <strong>{Math.round(patient.practice_accuracy_rate * 100)}%</strong>
            </div>
              <div className="metric">
                <span className="muted">Status</span>
                <strong>{patient.last_active_at ? "Active" : "New"}</strong>
              </div>
            </div>
          <div className="grid two" style={{ marginTop: 14 }}>
            <div className="metric">
              <span className="muted">API calls today</span>
              <strong style={{ fontSize: 22 }}>{patient.daily_api_calls}</strong>
            </div>
            <div className="metric">
              <span className="muted">Tokens today</span>
              <strong style={{ fontSize: 22 }}>{patient.daily_tokens_used}</strong>
            </div>
          </div>
        </Link>
      ))}
      {!data.patients.length ? <p className="subtitle">Students assigned to you will appear here.</p> : null}
    </section>
  );
}
