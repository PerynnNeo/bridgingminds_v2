import { NextResponse } from "next/server";
import { createServiceSupabase, getUserFromRequest } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { user, error } = await getUserFromRequest(request);
  if (!user) return new NextResponse(error, { status: 401 });

  const supabase = createServiceSupabase();
  const { data, error: profileError } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
  if (profileError?.message.includes("Could not find the table")) {
    return new NextResponse("Database setup is incomplete. Run supabase/schema.sql in the Supabase SQL editor.", { status: 500 });
  }
  if (profileError || !data) {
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
      .single();
    if (createError) return new NextResponse(createError.message, { status: 500 });
    return NextResponse.json({ profile: created });
  }
  return NextResponse.json({ profile: data });
}

export async function PATCH(request: Request) {
  const { user, error } = await getUserFromRequest(request);
  if (!user) return new NextResponse(error, { status: 401 });

  const body = (await request.json()) as { full_name?: string; role?: "user" | "therapist" };
  const supabase = createServiceSupabase();
  const { data, error: upsertError } = await supabase
    .from("profiles")
    .upsert({
      id: user.id,
      email: user.email,
      full_name: body.full_name,
      role: body.role ?? "user",
      last_active_at: new Date().toISOString(),
    })
    .select("*")
    .maybeSingle();

  if (upsertError?.message.includes("Could not find the table")) {
    return new NextResponse("Database setup is incomplete. Run supabase/schema.sql in the Supabase SQL editor.", { status: 500 });
  }
  if (upsertError) return new NextResponse(upsertError.message, { status: 500 });
  return NextResponse.json({ profile: data });
}
