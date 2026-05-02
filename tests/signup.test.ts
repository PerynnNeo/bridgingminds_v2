import { beforeEach, describe, expect, it, vi } from "vitest";
import { jsonRequest, makeSupabase, queryBuilder } from "./helpers";

const supabase = makeSupabase({
  profiles: () => queryBuilder({ data: { id: "user-1", email: "student@example.com" }, error: null }),
});

vi.mock("@/lib/supabase/server", () => ({
  createServiceSupabase: () => supabase,
}));

describe("POST /api/auth/signup", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    supabase.auth.admin.createUser.mockResolvedValue({
      data: { user: { id: "user-1", email: "student@example.com" } },
      error: null,
    });
  });

  it("creates a confirmed user and profile", async () => {
    const { POST } = await import("@/app/api/auth/signup/route");
    const response = await POST(
      jsonRequest("http://localhost/api/auth/signup", {
        email: "student@example.com",
        password: "password123",
        fullName: "Student One",
        role: "user",
      }),
    );

    expect(response.status).toBe(200);
    expect(supabase.auth.admin.createUser).toHaveBeenCalledWith(
      expect.objectContaining({
        email: "student@example.com",
        email_confirm: true,
        user_metadata: expect.objectContaining({ full_name: "Student One", role: "user" }),
      }),
    );
    expect(supabase.from).toHaveBeenCalledWith("profiles");
  });
});
