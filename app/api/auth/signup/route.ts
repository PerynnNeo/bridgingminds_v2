import { NextResponse } from "next/server";
import { createServiceSupabase } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const body = (await request.json()) as {
    email?: string;
    password?: string;
    fullName?: string;
    role?: "user" | "therapist";
  };

  if (!body.email || !body.password) {
    return new NextResponse("Email and password are required.", { status: 400 });
  }

  const supabase = createServiceSupabase();
  const { error: schemaError } = await supabase.from("profiles").select("id").limit(1);
  if (schemaError?.message.includes("Could not find the table")) {
    return new NextResponse("Database setup is incomplete. Run supabase/schema.sql in the Supabase SQL editor, then try signup again.", {
      status: 500,
    });
  }

  const { data, error } = await supabase.auth.admin.createUser({
    email: body.email,
    password: body.password,
    email_confirm: true,
    user_metadata: {
      full_name: body.fullName ?? "",
      role: body.role ?? "user",
    },
  });

  if (error) {
    return new NextResponse(error.message, { status: 400 });
  }

  const { error: profileError } = await supabase.from("profiles").upsert({
    id: data.user.id,
    email: data.user.email,
    full_name: body.fullName ?? "",
    role: body.role ?? "user",
    last_active_at: new Date().toISOString(),
  });

  if (profileError?.message.includes("Could not find the table")) {
    return new NextResponse("Database setup is incomplete. Run supabase/schema.sql in the Supabase SQL editor, then try signup again.", {
      status: 500,
    });
  }

  if (profileError) {
    return new NextResponse(profileError.message, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
