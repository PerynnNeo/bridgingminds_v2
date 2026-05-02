import { NextResponse } from "next/server";
import { createServiceSupabase, getUserFromRequest } from "@/lib/supabase/server";
import type { Difficulty, PracticeMode } from "@/lib/types";

export async function POST(request: Request) {
  const { user, error } = await getUserFromRequest(request);
  if (!user) return new NextResponse(error, { status: 401 });

  const body = (await request.json()) as {
    patientId?: string;
    name?: string;
    mode?: PracticeMode;
    difficulty?: Difficulty;
    items?: string;
  };

  if (!body.patientId || !body.name || !body.items) {
    return new NextResponse("Patient, list name, and practice items are required.", { status: 400 });
  }

  const items = body.items
    .split(/\r?\n|,/)
    .map((item) => item.trim())
    .filter(Boolean);

  if (!items.length) return new NextResponse("Add at least one word or sentence.", { status: 400 });

  const supabase = createServiceSupabase();
  const { data: therapist, error: therapistError } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (therapistError) return new NextResponse(therapistError.message, { status: 500 });
  if (!therapist || therapist.role !== "therapist") return new NextResponse("Therapist access required.", { status: 403 });

  const { data: patient, error: patientError } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", body.patientId)
    .eq("therapist_id", user.id)
    .maybeSingle();

  if (patientError) return new NextResponse(patientError.message, { status: 500 });
  if (!patient) return new NextResponse("This student is not assigned to you.", { status: 403 });

  const { data: list, error: insertError } = await supabase
    .from("word_lists")
    .insert({
      created_by: user.id,
      assigned_to: body.patientId,
      name: body.name,
      mode: body.mode ?? "word",
      difficulty: body.difficulty ?? "beginner",
      items,
      phoneme_sequences: null,
      svg_frame_sequences: null,
    })
    .select("*")
    .single();

  if (insertError) return new NextResponse(insertError.message, { status: 500 });
  return NextResponse.json({ list });
}
