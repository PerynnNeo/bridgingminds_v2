import { createServiceSupabase } from "@/lib/supabase/server";

export async function signedAudioUrl(path: string | null, expiresInSeconds = 60 * 60) {
  if (!path) return null;
  const supabase = createServiceSupabase();
  const { data, error } = await supabase.storage.from("translator-audio").createSignedUrl(path, expiresInSeconds);
  if (error) return null;
  return data.signedUrl;
}
