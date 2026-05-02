import { NextResponse } from "next/server";
import { fillerWordCounts, fluencyTrend, practiceAccuracy, topImprovedWords } from "@/lib/dashboard";
import { createServiceSupabase, getUserFromRequest } from "@/lib/supabase/server";
import type { PracticeAttempt, TranslatorFeedback, TranslatorSession, WordList } from "@/lib/types";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { user, error } = await getUserFromRequest(request);
  if (!user) return new NextResponse(error, { status: 401 });

  const { id } = await context.params;
  const supabase = createServiceSupabase();

  const { data: therapist, error: therapistError } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (therapistError) return new NextResponse(therapistError.message, { status: 500 });
  if (!therapist || therapist.role !== "therapist") return new NextResponse("Therapist access required.", { status: 403 });

  const { data: student, error: studentError } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", id)
    .eq("therapist_id", user.id)
    .maybeSingle();

  if (studentError) return new NextResponse(studentError.message, { status: 500 });
  if (!student) return new NextResponse("Student not found or not assigned to you.", { status: 404 });

  const [sessionsResult, attemptsResult, listsResult, feedbackResult] = await Promise.all([
    supabase.from("translator_sessions").select("*").eq("user_id", id).order("created_at", { ascending: false }).limit(80),
    supabase.from("practice_attempts").select("*").eq("user_id", id).order("created_at", { ascending: false }).limit(160),
    supabase.from("word_lists").select("*").eq("assigned_to", id).order("created_at", { ascending: false }),
    supabase.from("translator_feedback").select("*").eq("user_id", id).order("created_at", { ascending: false }).limit(30),
  ]);

  if (sessionsResult.error) return new NextResponse(sessionsResult.error.message, { status: 500 });
  if (attemptsResult.error) return new NextResponse(attemptsResult.error.message, { status: 500 });
  if (listsResult.error) return new NextResponse(listsResult.error.message, { status: 500 });
  if (feedbackResult.error) return new NextResponse(feedbackResult.error.message, { status: 500 });

  const sessions = (sessionsResult.data ?? []) as TranslatorSession[];
  const attempts = (attemptsResult.data ?? []) as PracticeAttempt[];
  const feedback = (feedbackResult.data ?? []) as TranslatorFeedback[];
  const fluencyScores = sessions.map((session) => session.fluency_score).filter((score): score is number => score != null);

  return NextResponse.json({
    studentDetail: {
      student,
      summary: {
        translatorSessions: sessions.length,
        practiceAttempts: attempts.length,
        avgFluency: fluencyScores.length ? fluencyScores.reduce((sum, score) => sum + score, 0) / fluencyScores.length : 0,
        practiceAccuracy: practiceAccuracy(attempts),
      },
      translator: {
        trend: fluencyTrend(sessions),
        fillerWords: fillerWordCounts(sessions),
        sessions,
      },
      practice: {
        attempts,
        topImprovedWords: topImprovedWords(attempts),
        assignedLists: (listsResult.data ?? []) as WordList[],
      },
      feedback,
    },
  });
}
