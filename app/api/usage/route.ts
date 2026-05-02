import { NextResponse } from "next/server";
import { getUserFromRequest } from "@/lib/supabase/server";
import { getUsageSummary } from "@/lib/usage";

export async function GET(request: Request) {
  const { user, error } = await getUserFromRequest(request);
  if (!user) return new NextResponse(error, { status: 401 });

  try {
    return NextResponse.json({ usage: await getUsageSummary(user.id) });
  } catch (err) {
    return new NextResponse(err instanceof Error ? err.message : "Unable to load usage.", { status: 500 });
  }
}
