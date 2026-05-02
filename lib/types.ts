export type UserRole = "user" | "therapist";
export type Difficulty = "beginner" | "intermediate" | "advanced";
export type PracticeMode = "word" | "sentence";

export type Profile = {
  id: string;
  email: string;
  full_name: string | null;
  role: UserRole;
  therapist_id: string | null;
  created_at: string;
  last_active_at: string | null;
};

export type TranslatorSession = {
  id: string;
  user_id: string;
  raw_transcript: string;
  rephrased_text: string;
  audio_storage_path: string | null;
  context: string;
  tokens_used: number;
  duration_seconds: number | null;
  flagged_words: string[];
  fluency_score: number | null;
  created_at: string;
};

export type TranslatorFeedback = {
  id: string;
  session_id: string;
  user_id: string;
  label: "correct" | "wrong";
  user_correction: string | null;
  raw_transcript: string;
  rephrased_text: string;
  created_at: string;
};

export type WordList = {
  id: string;
  created_by: string;
  assigned_to: string | null;
  name: string;
  mode: PracticeMode;
  difficulty: Difficulty;
  items: string[];
  phoneme_sequences: Record<string, string[]> | null;
  svg_frame_sequences: Record<string, number[]> | null;
  created_at: string;
};

export type PracticeAttempt = {
  id: string;
  session_id: string;
  user_id: string;
  target_item: string;
  transcript: string;
  transcript_match_score: number;
  phoneme_similarity_score: number;
  confidence_score: number;
  phoneme_diff: Array<{ position: number; expected: string; detected: string }> | null;
  suggestions: string[];
  passed: boolean;
  attempt_number: number;
  created_at: string;
};

export type PracticeSession = {
  id: string;
  user_id: string;
  word_list_id: string;
  mode: PracticeMode;
  difficulty: Difficulty;
  items_attempted: number;
  items_passed: number;
  avg_confidence_score: number | null;
  avg_transcript_match: number | null;
  avg_phoneme_similarity: number | null;
  duration_seconds: number | null;
  created_at: string;
};

export type DashboardData = {
  profile: Profile;
  therapist: Pick<Profile, "id" | "full_name" | "email"> | null;
  translator: {
    todayCount: number;
    weekCount: number;
    avgFluency: number;
    trend: Array<{ date: string; score: number }>;
    fillerWords: Array<{ word: string; count: number }>;
    history: TranslatorSession[];
  };
  practice: {
    accuracyRate: number;
    streak: number;
    topImprovedWords: Array<{ word: string; improvement: number }>;
    assignedLists: WordList[];
    generalLists: WordList[];
  };
  usage: {
    translator: { used: number; limit: number; remaining: number; tokens: number };
    practice: { used: number; limit: number; remaining: number; tokens: number };
  };
};

export type TherapistDashboardData = {
  therapist: Profile;
  patients: Array<
    Profile & {
      translator_sessions_count: number;
      avg_fluency_score: number;
      practice_accuracy_rate: number;
      daily_api_calls: number;
      daily_tokens_used: number;
      last_session_at: string | null;
    }
  >;
};
