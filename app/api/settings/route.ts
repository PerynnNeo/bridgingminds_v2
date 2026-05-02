import { NextResponse } from "next/server";
import { createServiceSupabase, getUserFromRequest } from "@/lib/supabase/server";

type SettingsBody = {
  fullName?: string;
  preferredVoice?: string;
  communicationGoal?: string;
  therapistSpecialty?: string;
  disconnectTherapist?: boolean;
};

export async function GET(request: Request) {
  const { user, error } = await getUserFromRequest(request);
  if (!user) return new NextResponse(error, { status: 401 });

  const supabase = createServiceSupabase();
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("*, therapist:therapist_id(id, full_name, email)")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) return new NextResponse(profileError.message, { status: 500 });
  return NextResponse.json({
    settings: {
      profile,
      metadata: user.user_metadata ?? {},
    },
  });
}

export async function PATCH(request: Request) {
  const { user, error } = await getUserFromRequest(request);
  if (!user) return new NextResponse(error, { status: 401 });

  const body = (await request.json()) as SettingsBody;
  const supabase = createServiceSupabase();
  const updates: Record<string, unknown> = {
    full_name: body.fullName ?? null,
    last_active_at: new Date().toISOString(),
  };

  if (body.disconnectTherapist) {
    updates.therapist_id = null;
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .update(updates)
    .eq("id", user.id)
    .select("*")
    .maybeSingle();

  if (profileError) return new NextResponse(profileError.message, { status: 500 });

  const nextMetadata = {
    ...(user.user_metadata ?? {}),
    full_name: body.fullName ?? "",
    preferred_voice: body.preferredVoice ?? "coral",
    communication_goal: body.communicationGoal ?? "",
    therapist_specialty: body.therapistSpecialty ?? "",
  };

  const { error: authError } = await supabase.auth.admin.updateUserById(user.id, {
    user_metadata: nextMetadata,
  });

  if (authError) return new NextResponse(authError.message, { status: 500 });

  return NextResponse.json({ profile, metadata: nextMetadata });
}

export async function DELETE(request: Request) {
  const { user, error } = await getUserFromRequest(request);
  if (!user) return new NextResponse(error, { status: 401 });

  const supabase = createServiceSupabase();
  const { error: deleteError } = await supabase.auth.admin.deleteUser(user.id);
  if (deleteError) return new NextResponse(deleteError.message, { status: 500 });

  return NextResponse.json({ ok: true });
}
