import type { Difficulty, WordList } from "@/lib/types";

export const difficultyThresholds: Record<Difficulty, number> = {
  beginner: 0.62,
  intermediate: 0.76,
  advanced: 0.88,
};

export const generalPracticeLists: Array<Omit<WordList, "id" | "created_by" | "assigned_to" | "created_at">> = [
  {
    name: "Everyday Confidence",
    mode: "sentence",
    difficulty: "beginner",
    items: ["I need a moment please", "Could you repeat that", "I would like some help"],
    phoneme_sequences: null,
    svg_frame_sequences: null,
  },
  {
    name: "Clear Starts",
    mode: "word",
    difficulty: "beginner",
    items: ["hello", "water", "today", "meeting", "thanks"],
    phoneme_sequences: null,
    svg_frame_sequences: null,
  },
  {
    name: "Workplace Phrases",
    mode: "sentence",
    difficulty: "intermediate",
    items: ["I have a question", "Let me explain my idea", "I can send that later"],
    phoneme_sequences: null,
    svg_frame_sequences: null,
  },
];
