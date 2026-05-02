import { NextResponse } from "next/server";
import { createServiceSupabase, getUserFromRequest } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { user, error } = await getUserFromRequest(request);
  if (!user) return new NextResponse(error, { status: 401 });

  const supabase = createServiceSupabase();
  const [assigned, general] = await Promise.all([
    supabase.from("word_lists").select("*").eq("assigned_to", user.id).order("created_at", { ascending: false }),
    supabase.from("word_lists").select("*").eq("created_by", user.id).is("assigned_to", null).order("created_at", { ascending: false }),
  ]);

  if (assigned.error) return new NextResponse(assigned.error.message, { status: 500 });
  if (general.error) return new NextResponse(general.error.message, { status: 500 });

  return NextResponse.json({ assignedLists: assigned.data ?? [], generalLists: general.data ?? [] });
}

export async function POST(request: Request) {
  const { user, error } = await getUserFromRequest(request);
  if (!user) return new NextResponse(error, { status: 401 });

  const body = await request.json();
  const supabase = createServiceSupabase();
  const { data, error: insertError } = await supabase
    .from("word_lists")
    .insert({
      created_by: user.id,
      assigned_to: body.assigned_to ?? null,
      name: body.name,
      mode: body.mode,
      difficulty: body.difficulty,
      items: body.items,
      phoneme_sequences: body.phoneme_sequences ?? null,
      svg_frame_sequences: body.svg_frame_sequences ?? null,
    })
    .select("*")
    .single();
  if (insertError) return new NextResponse(insertError.message, { status: 500 });
  return NextResponse.json({ list: data });
}
