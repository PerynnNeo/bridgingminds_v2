import type { PracticeAttempt, TranslatorSession } from "@/lib/types";

export function countSince<T extends { created_at: string }>(rows: T[], since: Date) {
  return rows.filter((row) => new Date(row.created_at) >= since).length;
}

export function fluencyTrend(rows: TranslatorSession[]) {
  const grouped = new Map<string, number[]>();
  rows.forEach((row) => {
    if (row.fluency_score == null) return;
    const key = row.created_at.slice(0, 10);
    grouped.set(key, [...(grouped.get(key) ?? []), row.fluency_score]);
  });
  return Array.from(grouped.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-7)
    .map(([date, scores]) => ({
      date,
      score: scores.reduce((sum, score) => sum + score, 0) / scores.length,
    }));
}

export function fillerWordCounts(rows: TranslatorSession[]) {
  const counts = new Map<string, number>();
  rows.forEach((row) => {
    row.flagged_words?.forEach((word) => counts.set(word, (counts.get(word) ?? 0) + 1));
  });
  return Array.from(counts.entries())
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);
}

export function practiceAccuracy(attempts: PracticeAttempt[]) {
  if (!attempts.length) return 0;
  return attempts.filter((attempt) => attempt.passed).length / attempts.length;
}

export function topImprovedWords(attempts: PracticeAttempt[]) {
  const grouped = new Map<string, PracticeAttempt[]>();
  attempts.forEach((attempt) => {
    grouped.set(attempt.target_item, [...(grouped.get(attempt.target_item) ?? []), attempt]);
  });
  return Array.from(grouped.entries())
    .map(([word, wordAttempts]) => {
      const sorted = wordAttempts.sort((a, b) => a.created_at.localeCompare(b.created_at));
      return {
        word,
        improvement: (sorted.at(-1)?.confidence_score ?? 0) - (sorted[0]?.confidence_score ?? 0),
      };
    })
    .filter((item) => item.improvement > 0)
    .sort((a, b) => b.improvement - a.improvement)
    .slice(0, 5);
}

export function practiceStreak(attempts: PracticeAttempt[]) {
  const passedDays = new Set(
    attempts.filter((attempt) => attempt.passed).map((attempt) => attempt.created_at.slice(0, 10)),
  );
  let streak = 0;
  const cursor = new Date();
  while (passedDays.has(cursor.toISOString().slice(0, 10))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}
