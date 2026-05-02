"use client";

import { BarChart3, Brain, ClipboardPlus, Dumbbell, Home, Languages, LogOut, Settings, Users } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { createBrowserSupabase } from "@/lib/supabase/client";
import { haptic } from "@/lib/haptics";
import type { Profile } from "@/lib/types";

const studentNav = [
  { href: "/profile", label: "Profile", icon: Home },
  { href: "/translator", label: "Translator", icon: Languages },
  { href: "/practice", label: "Practice", icon: Dumbbell },
  { href: "/settings", label: "Settings", icon: Settings },
];

const therapistNav = [
  { href: "/therapist", label: "Dashboard", icon: BarChart3 },
  { href: "/therapist/students", label: "Students", icon: Users },
  { href: "/therapist/assign", label: "Assign", icon: ClipboardPlus },
  { href: "/settings", label: "Settings", icon: Settings },
];

export default function AppFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = useMemo(() => createBrowserSupabase(), []);
  const [profile, setProfile] = useState<Profile | null>(null);

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) {
        router.replace("/login");
        return;
      }
      const response = await fetch("/api/profile", {
        headers: { Authorization: `Bearer ${data.session.access_token}` },
      });
      if (mounted && response.ok) {
        const json = (await response.json()) as { profile: Profile };
        setProfile(json.profile);
      }
    });
    return () => {
      mounted = false;
    };
  }, [router, supabase]);

  async function signOut() {
    await supabase.auth.signOut();
    router.replace("/login");
  }

  const nav = profile?.role === "therapist" ? therapistNav : studentNav;

  return (
    <main className="app-shell">
      <div className="screen">
        <header className="topbar">
          <Link href="/profile" className="brand">
            <span className="brand-mark">
              <Brain size={21} />
            </span>
            <span>BridgingMinds</span>
          </Link>
          <div className="row">
            {profile?.role === "therapist" && pathname !== "/therapist" ? (
              <Link className="primary dashboard-cta" href="/therapist" title="Open therapist dashboard">
                <BarChart3 size={18} />
                Dashboard
              </Link>
            ) : null}
            <button className="ghost" onClick={signOut} title="Sign out">
              <LogOut size={18} />
            </button>
          </div>
        </header>
        {children}
      </div>
      <nav className="bottom-nav" aria-label="Primary">
        {nav.map((item) => {
          const Icon = item.icon;
          const active = item.href === "/therapist" ? pathname === item.href : pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`nav-item ${active ? "active" : ""}`}
              data-tour={`nav-${item.href.replace("/", "")}`}
              onClick={() => haptic(8)}
            >
              <Icon size={20} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </main>
  );
}
