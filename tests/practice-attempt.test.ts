import { beforeEach, describe, expect, it, vi } from "vitest";
import { formRequest, makeSupabase, queryBuilder } from "./helpers";

const existingList = queryBuilder({ data: { id: "list-1" }, error: null });
const sessionInsert = queryBuilder({ data: { id: "practice-session-1" }, error: null });
const attemptInsert = queryBuilder({
  data: {
    id: "attempt-1",
    target_item: "hello",
    transcript: "hello",
    transcript_match_score: 1,
    phoneme_similarity_score: 1,
    confidence_score: 1,
    phoneme_diff: [],
    suggestions: ["Keep a steady rhythm."],
    passed: true,
  },
  error: null,
});
const usageInsert = queryBuilder({ data: {}, error: null });

const supabase = makeSupabase({
  word_lists: () => existingList,
  practice_sessions: () => sessionInsert,
  practice_attempts: () => attemptInsert,
  usage_logs: () => usageInsert,
});

vi.mock("@/lib/supabase/server", () => ({
  createServiceSupabase: () => supabase,
  getUserFromRequest: vi.fn().mockResolvedValue({ user: { id: "user-1" }, error: null }),
}));

vi.mock("@/lib/usage", () => ({
  dailyUsageLimits: { translator: 80, practice: 120 },
  hasUsageRemaining: vi.fn().mockResolvedValue(true),
}));

vi.mock("@/lib/ai", () => ({
  transcribeAudio: vi.fn().mockResolvedValue("hello"),
  similarity: vi.fn().mockReturnValue(1),
  practiceSuggestions: vi.fn().mockResolvedValue(["Keep a steady rhythm."]),
}));

vi.mock("@/lib/phonetics", () => ({
  phoneticSimilarity: vi.fn().mockReturnValue({ score: 1, diff: [] }),
}));

describe("POST /api/practice/attempt", () => {
  beforeEach(() => vi.clearAllMocks());

  it("scores and stores a practice attempt", async () => {
    const { POST } = await import("@/app/api/practice/attempt/route");
    const form = new FormData();
    form.append("audio", new Blob(["audio"], { type: "audio/webm" }), "practice.webm");
    form.append("target", "hello");
    form.append("difficulty", "beginner");
    form.append("mode", "word");
    form.append("listName", "Clear Starts");

    const response = await POST(formRequest("http://localhost/api/practice/attempt", form));
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.attempt.confidence_score).toBe(1);
    expect(sessionInsert.insert).toHaveBeenCalledWith(expect.objectContaining({ word_list_id: "list-1", items_passed: 1 }));
    expect(attemptInsert.insert).toHaveBeenCalledWith(expect.objectContaining({ target_item: "hello", passed: true }));
    expect(usageInsert.insert).toHaveBeenCalledWith(expect.objectContaining({ feature: "practice" }));
  });
});
