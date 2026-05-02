"use client";

import { Settings, Trash2, Unlink } from "lucide-react";
import { FormEvent, useEffect, useState } from "react";
import { createBrowserSupabase } from "@/lib/supabase/client";
import InstallPrompt from "@/components/InstallPrompt";
import { haptic } from "@/lib/haptics";
import { useSessionToken } from "@/components/useSessionToken";
import type { Profile } from "@/lib/types";

type SettingsResponse = {
  profile: Profile & { therapist?: { id: string; full_name: string | null; email: string } | null };
  metadata: Record<string, string>;
};

const voices = [
  { value: "coral", label: "Coral - warm and clear" },
  { value: "alloy", label: "Alloy - balanced" },
  { value: "sage", label: "Sage - calm" },
  { value: "nova", label: "Nova - bright" },
  { value: "shimmer", label: "Shimmer - gentle" },
  { value: "echo", label: "Echo - steady" },
];

export default function SettingsPage() {
  const token = useSessionToken();
  const [settings, setSettings] = useState<SettingsResponse | null>(null);
  const [fullName, setFullName] = useState("");
  const [preferredVoice, setPreferredVoice] = useState("coral");
  const [communicationGoal, setCommunicationGoal] = useState("");
  const [therapistSpecialty, setTherapistSpecialty] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function loadSettings() {
    if (!token) return;
    const response = await fetch("/api/settings", { headers: { Authorization: `Bearer ${token}` } });
    if (!response.ok) throw new Error(await response.text());
    const json = (await response.json()) as { settings: SettingsResponse };
    setSettings(json.settings);
    setFullName(json.settings.profile.full_name ?? "");
    setPreferredVoice(json.settings.metadata.preferred_voice ?? "coral");
    setCommunicationGoal(json.settings.metadata.communication_goal ?? "");
    setTherapistSpecialty(json.settings.metadata.therapist_specialty ?? "");
  }

  useEffect(() => {
    loadSettings().catch((err: Error) => setError(err.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  async function save(event: FormEvent) {
    event.preventDefault();
    haptic(10);
    if (!token) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ fullName, preferredVoice, communicationGoal, therapistSpecialty }),
      });
      if (!response.ok) throw new Error(await response.text());
      setMessage("Settings saved.");
      await loadSettings();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save settings.");
    } finally {
      setSaving(false);
    }
  }

  async function disconnectTherapist() {
    if (!token) return;
    haptic([8, 18, 8]);
    setError("");
    setMessage("");
    const confirmed = window.confirm("Disconnect from your therapist? They will no longer see your progress.");
    if (!confirmed) return;
    const response = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ fullName, preferredVoice, communicationGoal, therapistSpecialty, disconnectTherapist: true }),
    });
    if (!response.ok) {
      setError(await response.text());
      return;
    }
    setMessage("Therapist disconnected.");
    await loadSettings();
  }

  async function deleteAccount() {
    if (!token) return;
    haptic([10, 30, 10]);
    const confirmed = window.confirm("Delete your account and all app data? This cannot be undone.");
    if (!confirmed) return;
    setDeleting(true);
    setError("");
    try {
      const response = await fetch("/api/settings", {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error(await response.text());
      await createBrowserSupabase().auth.signOut();
      window.location.href = "/signup";
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete account.");
      setDeleting(false);
    }
  }

  if (error && !settings) return <div className="error">{error}</div>;

  return (
    <>
      <div className="topbar">
        <div>
          <h1 className="page-heading">Settings</h1>
          <p className="subtitle">Manage account details, voice preferences, therapist connection, and data.</p>
        </div>
        <span className="pill"><Settings size={15} /> Account</span>
      </div>

      {!settings ? (
        <div className="loading-stack" aria-label="Loading settings">
          <div className="loading-line" />
          <div className="loading-line" style={{ width: "68%" }} />
          <div className="loading-line" style={{ width: "46%" }} />
        </div>
      ) : (
        <div className="grid">
          {error ? <div className="error">{error}</div> : null}
          {message ? <div className="tutorial">{message}</div> : null}

          <form className="card form" onSubmit={save}>
            <h2 className="section-title" style={{ marginTop: 0 }}>Profile</h2>
            <label className="field">
              Display name
              <input className="input" value={fullName} onChange={(event) => setFullName(event.target.value)} />
            </label>
            <label className="field">
              Preferred voice
              <select className="select" value={preferredVoice} onChange={(event) => setPreferredVoice(event.target.value)}>
                {voices.map((voice) => (
                  <option key={voice.value} value={voice.value}>{voice.label}</option>
                ))}
              </select>
            </label>

            {settings.profile.role === "user" ? (
              <label className="field">
                Communication goal
                <textarea
                  className="textarea"
                  value={communicationGoal}
                  onChange={(event) => setCommunicationGoal(event.target.value)}
                  placeholder="Example: I want help speaking clearly in class discussions."
                />
              </label>
            ) : (
              <label className="field">
                Therapist specialty
                <textarea
                  className="textarea"
                  value={therapistSpecialty}
                  onChange={(event) => setTherapistSpecialty(event.target.value)}
                  placeholder="Example: Fluency, confidence building, school-age speech support."
                />
              </label>
            )}

            <button className="primary" disabled={saving}>{saving ? "Saving..." : "Save settings"}</button>
          </form>

          <section className="card">
            <h2 className="section-title" style={{ marginTop: 0 }}>Connection</h2>
            {settings.profile.role === "user" ? (
              settings.profile.therapist ? (
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <div>
                    <strong>{settings.profile.therapist.full_name || settings.profile.therapist.email}</strong>
                    <p className="subtitle" style={{ margin: "4px 0 0" }}>Your therapist can view your progress and assign practice.</p>
                  </div>
                  <button className="danger" onClick={disconnectTherapist}>
                    <Unlink size={17} />
                    Disconnect
                  </button>
                </div>
              ) : (
                <p className="subtitle" style={{ marginBottom: 0 }}>No therapist is currently connected. A therapist can assign you by your account email.</p>
              )
            ) : (
              <p className="subtitle" style={{ marginBottom: 0 }}>Students connect when you assign their registered email from the Students tab.</p>
            )}
          </section>

          <InstallPrompt />

          <section className="card danger-zone">
            <h2 className="section-title" style={{ marginTop: 0 }}>Delete account and data</h2>
            <p className="subtitle">This removes your auth account and cascades app data linked to your profile.</p>
            <button className="danger" onClick={deleteAccount} disabled={deleting}>
              <Trash2 size={17} />
              {deleting ? "Deleting..." : "Delete account"}
            </button>
          </section>
        </div>
      )}
    </>
  );
}
