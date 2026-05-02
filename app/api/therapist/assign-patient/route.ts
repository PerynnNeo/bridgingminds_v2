import { NextResponse } from "next/server";
import { createServiceSupabase, getUserFromRequest } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const { user, error } = await getUserFromRequest(request);
  if (!user) return new NextResponse(error, { status: 401 });

  const body = (await request.json()) as { email?: string };
  const email = body.email?.trim().toLowerCase();
  if (!email) return new NextResponse("Student email is required.", { status: 400 });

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
    .select("*")
    .ilike("email", email)
    .eq("role", "user")
    .maybeSingle();

  if (patientError) return new NextResponse(patientError.message, { status: 500 });
  if (!patient) return new NextResponse("No student account found with that email. Ask them to sign up first.", { status: 404 });
  if (patient.id === user.id) return new NextResponse("You cannot assign yourself as a student.", { status: 400 });

  const { data: updated, error: updateError } = await supabase
    .from("profiles")
    .update({ therapist_id: user.id })
    .eq("id", patient.id)
    .select("*")
    .single();

  if (updateError) return new NextResponse(updateError.message, { status: 500 });
  return NextResponse.json({ patient: updated });
}
