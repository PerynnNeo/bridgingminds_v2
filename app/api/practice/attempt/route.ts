import { NextResponse } from "next/server";
import { practiceSuggestions, similarity, transcribeAudio } from "@/lib/ai";
import { phoneticSimilarity } from "@/lib/phonetics";
import { difficultyThresholds } from "@/lib/practice";
import { createServiceSupabase, getUserFromRequest } from "@/lib/supabase/server";
import { dailyUsageLimits, hasUsageRemaining } from "@/lib/usage";
import type { Difficulty, PracticeMode } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  const { user, error } = await getUserFromRequest(request);
  if (!user) return new NextResponse(error, { status: 401 });

  const supabase = createServiceSupabase();
  const usageAllowed = await hasUsageRemaining(user.id, "practice");
  if (!usageAllowed) {
    return new NextResponse(`Daily practice limit reached (${dailyUsageLimits.practice}/day). Try again tomorrow.`, { status: 429 });
  }

  const form = await request.formData();
  const audio = form.get("audio");
  const target = String(form.get("target") ?? "");
  const difficulty = String(form.get("difficulty") ?? "beginner") as Difficulty;
  const mode = String(form.get("mode") ?? "word") as PracticeMode;
  let wordListId = String(form.get("wordListId") ?? "");
  const listName = String(form.get("listName") ?? "General Practice");

  if (!(audio instanceof Blob) || !target) return new NextResponse("Missing audio or target.", { status: 400 });

  try {
    if (!wordListId) {
      const { data: existingList, error: existingListError } = await supabase
        .from("word_lists")
        .select("id")
        .eq("created_by", user.id)
        .is("assigned_to", null)
        .ilike("name", listName)
        .maybeSingle();
      if (existingListError) throw existingListError;

      if (existingList) {
        wordListId = existingList.id;
      } else {
        const { data: list, error: listError } = await supabase
          .from("word_lists")
          .insert({
            created_by: user.id,
            assigned_to: null,
            name: listName,
            mode,
            difficulty,
            items: [target],
          })
          .select("*")
          .single();
        if (listError) throw listError;
        wordListId = list.id;
      }
    }

    const transcript = await transcribeAudio(audio, "practice.webm");
    const transcriptMatch = similarity(target, transcript);
    const phonetic = phoneticSimilarity(target, transcript);
    const phonemeSimilarity = phonetic.score;
    const confidence = transcriptMatch * 0.6 + phonemeSimilarity * 0.4;
    const passed = confidence >= difficultyThresholds[difficulty];
    const suggestions = await practiceSuggestions(target, transcript, confidence);

    const { data: session, error: sessionError } = await supabase
      .from("practice_sessions")
      .insert({
        user_id: user.id,
        word_list_id: wordListId,
        mode,
        difficulty,
        items_attempted: 1,
        items_passed: passed ? 1 : 0,
        avg_confidence_score: confidence,
        avg_transcript_match: transcriptMatch,
        avg_phoneme_similarity: phonemeSimilarity,
      })
      .select("*")
      .single();
    if (sessionError) throw sessionError;

    const { data: attempt, error: attemptError } = await supabase
      .from("practice_attempts")
      .insert({
        session_id: session.id,
        user_id: user.id,
        target_item: target,
        transcript,
        transcript_match_score: transcriptMatch,
        phoneme_similarity_score: phonemeSimilarity,
        confidence_score: confidence,
        phoneme_diff: phonetic.diff,
        suggestions,
        passed,
        attempt_number: 1,
      })
      .select("*")
      .single();
    if (attemptError) throw attemptError;

    await supabase.from("usage_logs").insert({ user_id: user.id, feature: "practice", tokens_used: 0 });
    return NextResponse.json({ session, attempt });
  } catch (err) {
    return new NextResponse(err instanceof Error ? err.message : "Practice pipeline failed.", { status: 500 });
  }
}
