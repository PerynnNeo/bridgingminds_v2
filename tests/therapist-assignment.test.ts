import { beforeEach, describe, expect, it, vi } from "vitest";
import { jsonRequest, makeSupabase, queryBuilder } from "./helpers";

const therapistQuery = queryBuilder({ data: { id: "therapist-1", role: "therapist" }, error: null });
const patientQuery = queryBuilder({ data: { id: "student-1", email: "student@example.com", role: "user" }, error: null });
const updateQuery = queryBuilder({ data: { id: "student-1", therapist_id: "therapist-1" }, error: null });

const supabase = makeSupabase({
  profiles: vi.fn(),
});

vi.mock("@/lib/supabase/server", () => ({
  createServiceSupabase: () => supabase,
  getUserFromRequest: vi.fn().mockResolvedValue({ user: { id: "therapist-1" }, error: null }),
}));

describe("POST /api/therapist/assign-patient", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    let call = 0;
    supabase.from.mockImplementation(() => {
      call += 1;
      if (call === 1) return therapistQuery;
      if (call === 2) return patientQuery;
      return updateQuery;
    });
  });

  it("assigns an existing student to the therapist by email", async () => {
    const { POST } = await import("@/app/api/therapist/assign-patient/route");
    const response = await POST(jsonRequest("http://localhost/api/therapist/assign-patient", { email: "student@example.com" }));
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.patient.therapist_id).toBe("therapist-1");
    expect(patientQuery.ilike).toHaveBeenCalledWith("email", "student@example.com");
    expect(updateQuery.update).toHaveBeenCalledWith({ therapist_id: "therapist-1" });
  });
});
