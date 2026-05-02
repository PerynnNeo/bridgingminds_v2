import { NextResponse } from "next/server";
import { createServiceSupabase, getUserFromRequest } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const { user, error } = await getUserFromRequest(request);
  if (!user) return new NextResponse(error, { status: 401 });

  const body = (await request.json()) as {
    sessionId: string;
    label: "correct" | "wrong";
    userCorrection?: string | null;
  };
  const supabase = createServiceSupabase();
  const { data: session, error: sessionError } = await supabase
    .from("translator_sessions")
    .select("*")
    .eq("id", body.sessionId)
    .eq("user_id", user.id)
    .single();
  if (sessionError) return new NextResponse(sessionError.message, { status: 404 });

  const { error: insertError } = await supabase.from("translator_feedback").insert({
    session_id: body.sessionId,
    user_id: user.id,
    label: body.label,
    user_correction: body.userCorrection ?? null,
    raw_transcript: session.raw_transcript,
    rephrased_text: session.rephrased_text,
  });
  if (insertError) return new NextResponse(insertError.message, { status: 500 });

  return NextResponse.json({ ok: true });
}
