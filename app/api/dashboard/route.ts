import { NextResponse } from "next/server";
import { countSince, fillerWordCounts, fluencyTrend, practiceAccuracy, practiceStreak, topImprovedWords } from "@/lib/dashboard";
import { signedAudioUrl } from "@/lib/audio";
import { createServiceSupabase, getUserFromRequest } from "@/lib/supabase/server";
import { getUsageSummary } from "@/lib/usage";
import type { PracticeAttempt, TranslatorSession, WordList } from "@/lib/types";

export async function GET(request: Request) {
  const { user, error } = await getUserFromRequest(request);
  if (!user) return new NextResponse(error, { status: 401 });

  const supabase = createServiceSupabase();
  const { data: profile, error: profileError } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
  if (profileError?.message.includes("Could not find the table")) {
    return new NextResponse("Database setup is incomplete. Run supabase/schema.sql in the Supabase SQL editor.", { status: 500 });
  }
  if (profileError) return new NextResponse(profileError.message, { status: 500 });
  if (!profile) {
    const { data: created, error: createError } = await supabase
      .from("profiles")
      .upsert({
        id: user.id,
        email: user.email,
        full_name: user.user_metadata?.full_name ?? "",
        role: user.user_metadata?.role ?? "user",
        last_active_at: new Date().toISOString(),
      })
      .select("*")
      .maybeSingle();
    if (createError) return new NextResponse(createError.message, { status: 500 });
    if (!created) return new NextResponse("Unable to create profile.", { status: 500 });
    return buildDashboard(created, user.id);
  }

  return buildDashboard(profile, user.id);
}

async function buildDashboard(profile: Record<string, any>, userId: string) {
  const supabase = createServiceSupabase();
  const usage = await getUsageSummary(userId);
  const [sessionsResult, attemptsResult, assignedResult, generalResult, therapistResult] = await Promise.all([
    supabase.from("translator_sessions").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(50),
    supabase.from("practice_attempts").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(200),
    supabase.from("word_lists").select("*").eq("assigned_to", userId).order("created_at", { ascending: false }),
    supabase.from("word_lists").select("*").eq("created_by", userId).is("assigned_to", null).order("created_at", { ascending: false }),
    profile.therapist_id ? supabase.from("profiles").select("id,full_name,email").eq("id", profile.therapist_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);

  const sessions = (sessionsResult.data ?? []) as TranslatorSession[];
  const attempts = (attemptsResult.data ?? []) as PracticeAttempt[];
  const now = new Date();
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const week = new Date(now);
  week.setDate(week.getDate() - 7);
  const fluencyScores = sessions.map((row) => row.fluency_score).filter((score): score is number => score != null);

  const history = await Promise.all(
    sessions.map(async (session) => ({
      ...session,
      audio_storage_path: await signedAudioUrl(session.audio_storage_path),
    })),
  );

  return NextResponse.json({
    dashboard: {
      profile,
      therapist: therapistResult.data,
      translator: {
        todayCount: countSince(sessions, today),
        weekCount: countSince(sessions, week),
        avgFluency: fluencyScores.length ? fluencyScores.reduce((sum, score) => sum + score, 0) / fluencyScores.length : 0,
        trend: fluencyTrend(sessions),
        fillerWords: fillerWordCounts(sessions),
        history,
      },
      practice: {
        accuracyRate: practiceAccuracy(attempts),
        streak: practiceStreak(attempts),
        topImprovedWords: topImprovedWords(attempts),
        assignedLists: (assignedResult.data ?? []) as WordList[],
        generalLists: (generalResult.data ?? []) as WordList[],
      },
      usage,
    },
  });
}
