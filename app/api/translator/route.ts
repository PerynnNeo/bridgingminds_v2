import { NextResponse } from "next/server";
import { calculateFluencyScore, clarifyTranscript, detectFillerWords, generateSpeech, transcribeAudio } from "@/lib/ai";
import { signedAudioUrl } from "@/lib/audio";
import { createServiceSupabase, getUserFromRequest } from "@/lib/supabase/server";
import { dailyUsageLimits, hasUsageRemaining } from "@/lib/usage";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  const { user, error } = await getUserFromRequest(request);
  if (!user) return new NextResponse(error, { status: 401 });

  const supabase = createServiceSupabase();
  const usageAllowed = await hasUsageRemaining(user.id, "translator");
  if (!usageAllowed) {
    return new NextResponse(`Daily translator limit reached (${dailyUsageLimits.translator}/day). Try again tomorrow.`, { status: 429 });
  }

  const form = await request.formData();
  const audio = form.get("audio");
  const context = String(form.get("context") ?? "general");
  if (!(audio instanceof Blob)) return new NextResponse("Missing audio file.", { status: 400 });

  try {
    const rawTranscript = await transcribeAudio(audio, "speech.webm");
    const clarified = await clarifyTranscript(rawTranscript, context);
    const speech = await generateSpeech(clarified.text, String(user.user_metadata?.preferred_voice ?? "coral"));
    const sessionId = crypto.randomUUID();
    const storagePath = `${user.id}/${sessionId}.mp3`;
    const flaggedWords = detectFillerWords(rawTranscript);
    const fluencyScore = calculateFluencyScore(rawTranscript);

    const upload = await supabase.storage.from("translator-audio").upload(storagePath, speech, {
      contentType: "audio/mpeg",
      upsert: true,
    });
    if (upload.error) throw upload.error;

    const { data: session, error: insertError } = await supabase
      .from("translator_sessions")
      .insert({
        id: sessionId,
        user_id: user.id,
        raw_transcript: rawTranscript,
        rephrased_text: clarified.text,
        audio_storage_path: storagePath,
        context,
        tokens_used: clarified.tokensUsed,
        flagged_words: flaggedWords,
        fluency_score: fluencyScore,
      })
      .select("*")
      .single();
    if (insertError) throw insertError;

    await supabase.from("usage_logs").insert({ user_id: user.id, feature: "translator", tokens_used: clarified.tokensUsed });

    return NextResponse.json({
      result: {
        sessionId: session.id,
        rawTranscript,
        rephrasedText: clarified.text,
        audioUrl: await signedAudioUrl(storagePath),
        fluencyScore,
        flaggedWords,
      },
    });
  } catch (err) {
    return new NextResponse(err instanceof Error ? err.message : "Translator pipeline failed.", { status: 500 });
  }
}
