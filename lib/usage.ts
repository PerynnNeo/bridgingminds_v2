import { createServiceSupabase } from "@/lib/supabase/server";

export const dailyUsageLimits = {
  translator: 80,
  practice: 120,
} as const;

export type UsageFeature = keyof typeof dailyUsageLimits;

export async function getUsageSummary(userId: string) {
  const supabase = createServiceSupabase();
  const since = new Date();
  since.setDate(since.getDate() - 1);

  const { data, error } = await supabase
    .from("usage_logs")
    .select("feature,tokens_used")
    .eq("user_id", userId)
    .gte("created_at", since.toISOString());

  if (error) throw error;

  const used = {
    translator: 0,
    practice: 0,
  };
  const tokens = {
    translator: 0,
    practice: 0,
  };

  (data ?? []).forEach((row: { feature: UsageFeature; tokens_used: number }) => {
    if (row.feature in used) {
      used[row.feature] += 1;
      tokens[row.feature] += row.tokens_used ?? 0;
    }
  });

  return {
    translator: {
      used: used.translator,
      limit: dailyUsageLimits.translator,
      remaining: Math.max(0, dailyUsageLimits.translator - used.translator),
      tokens: tokens.translator,
    },
    practice: {
      used: used.practice,
      limit: dailyUsageLimits.practice,
      remaining: Math.max(0, dailyUsageLimits.practice - used.practice),
      tokens: tokens.practice,
    },
  };
}

export async function hasUsageRemaining(userId: string, feature: UsageFeature) {
  const summary = await getUsageSummary(userId);
  return summary[feature].remaining > 0;
}
