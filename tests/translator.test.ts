import { beforeEach, describe, expect, it, vi } from "vitest";
import { formRequest, makeSupabase, queryBuilder } from "./helpers";

const sessionInsert = queryBuilder({
  data: { id: "session-1" },
  error: null,
});
const usageInsert = queryBuilder({ data: {}, error: null });

const supabase = makeSupabase({
  usage_logs: vi.fn(() => usageInsert),
  translator_sessions: vi.fn(() => sessionInsert),
});

vi.mock("@/lib/supabase/server", () => ({
  createServiceSupabase: () => supabase,
  getUserFromRequest: vi.fn().mockResolvedValue({
    user: { id: "user-1", user_metadata: { preferred_voice: "coral" } },
    error: null,
  }),
}));

vi.mock("@/lib/usage", () => ({
  dailyUsageLimits: { translator: 80, practice: 120 },
  hasUsageRemaining: vi.fn().mockResolvedValue(true),
}));

vi.mock("@/lib/ai", () => ({
  transcribeAudio: vi.fn().mockResolvedValue("um I need help"),
  clarifyTranscript: vi.fn().mockResolvedValue({ text: "I need help.", tokensUsed: 42 }),
  generateSpeech: vi.fn().mockResolvedValue(new ArrayBuffer(8)),
  detectFillerWords: vi.fn().mockReturnValue(["um"]),
  calculateFluencyScore: vi.fn().mockReturnValue(0.75),
}));

vi.mock("@/lib/audio", () => ({
  signedAudioUrl: vi.fn().mockResolvedValue("https://signed.example/audio.mp3"),
}));

describe("POST /api/translator", () => {
  beforeEach(() => vi.clearAllMocks());

  it("logs translator sessions, usage, and returns signed audio", async () => {
    const { POST } = await import("@/app/api/translator/route");
    const form = new FormData();
    form.append("audio", new Blob(["audio"], { type: "audio/webm" }), "speech.webm");
    form.append("context", "general");

    const response = await POST(formRequest("http://localhost/api/translator", form));
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.result.rephrasedText).toBe("I need help.");
    expect(json.result.audioUrl).toContain("signed.example");
    expect(sessionInsert.insert).toHaveBeenCalledWith(expect.objectContaining({ user_id: "user-1", tokens_used: 42 }));
    expect(usageInsert.insert).toHaveBeenCalledWith(expect.objectContaining({ user_id: "user-1", feature: "translator" }));
  });
});
