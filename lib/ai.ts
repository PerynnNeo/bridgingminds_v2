const fillerWords = ["um", "uh", "erm", "like", "you know", "actually", "basically", "literally"];

export function detectFillerWords(text: string) {
  const lower = text.toLowerCase();
  return fillerWords.filter((word) => new RegExp(`\\b${word.replace(" ", "\\s+")}\\b`, "i").test(lower));
}

export function calculateFluencyScore(text: string) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 0;
  const fillerCount = detectFillerWords(text).length;
  return Math.max(0, Math.min(1, 1 - fillerCount / words.length));
}

export async function transcribeAudio(audio: Blob, filename: string) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("OPENAI_API_KEY is not configured.");

  const form = new FormData();
  form.append("file", audio, filename);
  form.append("model", "whisper-1");
  form.append("response_format", "json");

  const response = await fetch("https://api.openai.com/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form,
  });

  if (!response.ok) {
    throw new Error(`Transcription failed: ${await response.text()}`);
  }

  const data = (await response.json()) as { text?: string };
  return data.text?.trim() ?? "";
}

export async function clarifyTranscript(rawTranscript: string, context: string) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("OPENAI_API_KEY is not configured.");

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      temperature: 0.35,
      messages: [
        {
          role: "system",
          content:
            "You are BridgingMinds, a calm communication assistant. Rewrite disrupted speech into one clear, natural sentence while preserving the speaker's intent, tone, and first-person perspective. Do not add facts.",
        },
        {
          role: "user",
          content: `Context: ${context || "general"}\nRaw transcript: ${rawTranscript}`,
        },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`Clarification failed: ${await response.text()}`);
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    usage?: { total_tokens?: number };
  };

  return {
    text: data.choices?.[0]?.message?.content?.trim() ?? rawTranscript,
    tokensUsed: data.usage?.total_tokens ?? 0,
  };
}

export async function generateSpeech(text: string, preferredVoice?: string) {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) return generateOpenAISpeech(text, preferredVoice);

  const voiceId = preferredVoice?.startsWith("eleven:")
    ? preferredVoice.replace("eleven:", "")
    : process.env.ELEVENLABS_VOICE_ID ?? "21m00Tcm4TlvDq8ikWAM";
  const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
    method: "POST",
    headers: {
      "xi-api-key": apiKey,
      "Content-Type": "application/json",
      Accept: "audio/mpeg",
    },
    body: JSON.stringify({
      text,
      model_id: "eleven_multilingual_v2",
      voice_settings: {
        stability: 0.56,
        similarity_boost: 0.78,
        style: 0.22,
        use_speaker_boost: true,
      },
    }),
  });

  if (!response.ok) {
    const detail = await response.text();
    if (detail.includes("paid_plan_required") || detail.includes("payment_required")) {
      return generateOpenAISpeech(text, preferredVoice);
    }
    throw new Error(`Speech generation failed: ${detail}`);
  }

  return await response.arrayBuffer();
}

async function generateOpenAISpeech(text: string, preferredVoice?: string) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("OPENAI_API_KEY is not configured.");

  const response = await fetch("https://api.openai.com/v1/audio/speech", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: process.env.OPENAI_TTS_MODEL ?? "gpt-4o-mini-tts",
      voice: normalizeOpenAIVoice(preferredVoice) ?? process.env.OPENAI_TTS_VOICE ?? "coral",
      input: text,
      instructions: "Speak gently and clearly, with a calm supportive tone. The voice is AI-generated.",
    }),
  });

  if (!response.ok) {
    throw new Error(`OpenAI speech generation failed: ${await response.text()}`);
  }

  return await response.arrayBuffer();
}

function normalizeOpenAIVoice(voice?: string) {
  const normalized = voice?.replace("openai:", "");
  const allowed = new Set(["alloy", "ash", "ballad", "coral", "echo", "fable", "nova", "onyx", "sage", "shimmer"]);
  return normalized && allowed.has(normalized) ? normalized : null;
}

export function similarity(a: string, b: string) {
  const left = a.toLowerCase().replace(/[^\w\s]/g, "").trim();
  const right = b.toLowerCase().replace(/[^\w\s]/g, "").trim();
  const distance = levenshtein(left, right);
  const longest = Math.max(left.length, right.length, 1);
  return Math.max(0, 1 - distance / longest);
}

function levenshtein(a: string, b: string) {
  const dp = Array.from({ length: a.length + 1 }, () => Array<number>(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i += 1) dp[i][0] = i;
  for (let j = 0; j <= b.length; j += 1) dp[0][j] = j;
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[a.length][b.length];
}

export async function practiceSuggestions(target: string, transcript: string, score: number) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("OPENAI_API_KEY is not configured.");

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      temperature: 0.25,
      messages: [
        {
          role: "system",
          content:
            "You are a supportive speech practice coach. Return exactly three short, practical pronunciation tips as a JSON array of strings. Be kind and non-clinical.",
        },
        {
          role: "user",
          content: `Target: ${target}\nHeard: ${transcript}\nMatch score: ${score.toFixed(2)}`,
        },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`Suggestion generation failed: ${await response.text()}`);
  }

  const data = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const content = data.choices?.[0]?.message?.content ?? "[]";
  const cleaned = content.replace(/```(?:json)?/gi, "").replace(/```/g, "").trim();
  try {
    const parsed = JSON.parse(cleaned) as unknown;
    if (Array.isArray(parsed)) {
      return parsed.map(String).map(cleanSuggestion).filter(Boolean).slice(0, 3);
    }
  } catch {
    return cleaned
      .split(/\n+/)
      .map(cleanSuggestion)
      .filter(Boolean)
      .slice(0, 3);
  }

  return cleaned
    .split(/\n+/)
    .map(cleanSuggestion)
    .filter(Boolean)
    .slice(0, 3);
}

function cleanSuggestion(value: string) {
  return value
    .replace(/^[-*\d.\s[\]",`]+/, "")
    .replace(/["'`,\]\[]+$/g, "")
    .trim();
}
