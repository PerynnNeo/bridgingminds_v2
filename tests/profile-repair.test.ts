import { beforeEach, describe, expect, it, vi } from "vitest";
import { authorizedRequest, makeSupabase, queryBuilder } from "./helpers";

const missingProfile = queryBuilder({ data: null, error: null });
const createdProfile = queryBuilder({
  data: { id: "user-1", email: "student@example.com", full_name: "Student One", role: "user" },
  error: null,
});

const supabase = makeSupabase({
  profiles: vi.fn(() => missingProfile),
});

vi.mock("@/lib/supabase/server", () => ({
  createServiceSupabase: () => supabase,
  getUserFromRequest: vi.fn().mockResolvedValue({
    user: {
      id: "user-1",
      email: "student@example.com",
      user_metadata: { full_name: "Student One", role: "user" },
    },
    error: null,
  }),
}));

describe("GET /api/profile", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    supabase.from.mockImplementation((table: string) => {
      if (table !== "profiles") return queryBuilder();
      return supabase.from.mock.calls.filter(([name]) => name === "profiles").length === 1 ? missingProfile : createdProfile;
    });
  });

  it("repairs a missing profile for an authenticated user", async () => {
    const { GET } = await import("@/app/api/profile/route");
    const response = await GET(authorizedRequest("http://localhost/api/profile"));
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.profile.id).toBe("user-1");
    expect(createdProfile.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "user-1",
        email: "student@example.com",
        role: "user",
      }),
    );
  });
});
