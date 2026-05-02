"use client";

import { Brain, LogIn, UserPlus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useMemo, useState } from "react";
import { createBrowserSupabase } from "@/lib/supabase/client";
import { haptic } from "@/lib/haptics";

export default function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const supabase = useMemo(() => createBrowserSupabase(), []);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<"user" | "therapist">("user");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    haptic(10);
    setError("");
    setLoading(true);

    if (mode === "signup") {
      const createResponse = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, fullName, role }),
      });

      if (!createResponse.ok) {
        setError(await createResponse.text());
        setLoading(false);
        return;
      }
    }

    const result = await supabase.auth.signInWithPassword({ email, password });

    if (result.error) {
      setError(result.error.message);
      setLoading(false);
      return;
    }

    if (mode === "signup" && result.data.user) {
      localStorage.setItem("bridgingminds:first-run", "true");
      localStorage.removeItem("bridgingminds:onboarding:profile");
    }

    const token = result.data.session?.access_token;
    let destination = "/profile";
    if (token) {
      const profileResponse = await fetch("/api/profile", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (profileResponse.ok) {
        const json = await profileResponse.json();
        if (json.profile?.role === "therapist") destination = "/therapist";
      }
    }

    router.replace(destination);
    router.refresh();
  }

  return (
    <main className="auth-shell">
      <section className="auth-panel">
        <div className="brand">
          <span className="brand-mark">
            <Brain size={21} />
          </span>
          <span>BridgingMinds</span>
        </div>
        <h1 className="title">{mode === "login" ? "Welcome back" : "Create your account"}</h1>
        <p className="subtitle">
          {mode === "login"
            ? "Open your communication assistant, progress dashboard, and practice tools."
            : "Start with a calm, private space for clearer expression and speech practice."}
        </p>
        <form className="form" onSubmit={submit}>
          {mode === "signup" ? (
            <>
              <label className="field">
                Full name
                <input className="input" value={fullName} onChange={(event) => setFullName(event.target.value)} required />
              </label>
              <label className="field">
                Account type
                <select className="select" value={role} onChange={(event) => setRole(event.target.value as "user" | "therapist")}>
                  <option value="user">User</option>
                  <option value="therapist">Therapist</option>
                </select>
              </label>
            </>
          ) : null}
          <label className="field">
            Email
            <input className="input" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
          </label>
          <label className="field">
            Password
            <input className="input" type="password" value={password} onChange={(event) => setPassword(event.target.value)} required />
          </label>
          {error ? <div className="error">{error}</div> : null}
          <button className="primary" disabled={loading}>
            {mode === "login" ? <LogIn size={18} /> : <UserPlus size={18} />}
            {loading ? "Please wait" : mode === "login" ? "Sign in" : "Create account"}
          </button>
        </form>
        <p className="subtitle" style={{ marginTop: 18, marginBottom: 0 }}>
          {mode === "login" ? "New here? " : "Already have an account? "}
          <Link href={mode === "login" ? "/signup" : "/login"}>
            {mode === "login" ? "Create an account" : "Sign in"}
          </Link>
        </p>
      </section>
    </main>
  );
}
