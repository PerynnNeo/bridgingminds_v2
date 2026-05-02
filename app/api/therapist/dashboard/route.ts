import { NextResponse } from "next/server";
import { practiceAccuracy } from "@/lib/dashboard";
import { createServiceSupabase, getUserFromRequest } from "@/lib/supabase/server";
import type { PracticeAttempt, TranslatorSession } from "@/lib/types";

export async function GET(request: Request) {
  const { user, error } = await getUserFromRequest(request);
  if (!user) return new NextResponse(error, { status: 401 });

  const supabase = createServiceSupabase();
  const { data: therapist, error: therapistError } = await supabase.from("profiles").select("*").eq("id", user.id).single();
  if (therapistError) return new NextResponse(therapistError.message, { status: 500 });
  if (therapist.role !== "therapist") return new NextResponse("Therapist access required.", { status: 403 });

  const { data: patients, error: patientsError } = await supabase.from("profiles").select("*").eq("therapist_id", user.id);
  if (patientsError) return new NextResponse(patientsError.message, { status: 500 });

  const patientIds = (patients ?? []).map((patient) => patient.id);
  const [sessionsResult, attemptsResult] = await Promise.all([
    patientIds.length
      ? supabase.from("translator_sessions").select("*").in("user_id", patientIds)
      : Promise.resolve({ data: [] as TranslatorSession[] }),
    patientIds.length
      ? supabase.from("practice_attempts").select("*").in("user_id", patientIds)
      : Promise.resolve({ data: [] as PracticeAttempt[] }),
  ]);
  const since = new Date();
  since.setDate(since.getDate() - 1);
  const usageResult = patientIds.length
    ? await supabase.from("usage_logs").select("*").in("user_id", patientIds).gte("created_at", since.toISOString())
    : { data: [] };

  const sessions = (sessionsResult.data ?? []) as TranslatorSession[];
  const attempts = (attemptsResult.data ?? []) as PracticeAttempt[];
  const usageRows = (usageResult.data ?? []) as Array<{ user_id: string; tokens_used: number }>;

  return NextResponse.json({
    dashboard: {
      therapist,
      patients: (patients ?? []).map((patient) => {
        const patientSessions = sessions.filter((session) => session.user_id === patient.id);
        const patientAttempts = attempts.filter((attempt) => attempt.user_id === patient.id);
        const patientUsage = usageRows.filter((row) => row.user_id === patient.id);
        const scores = patientSessions.map((session) => session.fluency_score).filter((score): score is number => score != null);
        const lastSession = patientSessions.sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
        return {
          ...patient,
          translator_sessions_count: patientSessions.length,
          avg_fluency_score: scores.length ? scores.reduce((sum, score) => sum + score, 0) / scores.length : 0,
          practice_accuracy_rate: practiceAccuracy(patientAttempts),
          daily_api_calls: patientUsage.length,
          daily_tokens_used: patientUsage.reduce((sum, row) => sum + (row.tokens_used ?? 0), 0),
          last_session_at: lastSession?.created_at ?? null,
        };
      }),
    },
  });
}
