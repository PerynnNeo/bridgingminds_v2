export type PhonemeDiff = Array<{ position: number; expected: string; detected: string }>;

const digraphs: Array<[RegExp, string]> = [
  [/tion/g, "SH AH N"],
  [/sion/g, "ZH AH N"],
  [/ough/g, "OW"],
  [/igh/g, "AY"],
  [/ph/g, "F"],
  [/sh/g, "SH"],
  [/ch/g, "CH"],
  [/th/g, "TH"],
  [/wh/g, "W"],
  [/ck/g, "K"],
  [/qu/g, "K W"],
  [/ng/g, "NG"],
  [/ee/g, "IY"],
  [/ea/g, "IY"],
  [/oo/g, "UW"],
  [/ai/g, "EY"],
  [/ay/g, "EY"],
  [/oi/g, "OY"],
  [/oy/g, "OY"],
  [/ou/g, "AW"],
  [/ow/g, "AW"],
];

const letters: Record<string, string> = {
  a: "AE",
  b: "B",
  c: "K",
  d: "D",
  e: "EH",
  f: "F",
  g: "G",
  h: "HH",
  i: "IH",
  j: "JH",
  k: "K",
  l: "L",
  m: "M",
  n: "N",
  o: "AA",
  p: "P",
  q: "K",
  r: "R",
  s: "S",
  t: "T",
  u: "AH",
  v: "V",
  w: "W",
  x: "K S",
  y: "Y",
  z: "Z",
};

const equivalentGroups = [
  new Set(["B", "P"]),
  new Set(["D", "T"]),
  new Set(["G", "K"]),
  new Set(["F", "V"]),
  new Set(["S", "Z"]),
  new Set(["SH", "ZH", "CH", "JH"]),
  new Set(["AE", "EH", "AH", "AA"]),
  new Set(["IY", "IH", "Y"]),
  new Set(["UW", "UH", "W"]),
];

export function phonemeTokens(text: string) {
  const normalizedWords = text
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);

  return normalizedWords.flatMap((word) => wordToPhonemes(word));
}

export function phoneticSimilarity(expected: string, detected: string) {
  const expectedTokens = phonemeTokens(expected);
  const detectedTokens = phonemeTokens(detected);
  if (!expectedTokens.length && !detectedTokens.length) return { score: 1, diff: [] as PhonemeDiff };
  if (!expectedTokens.length || !detectedTokens.length) {
    return { score: 0, diff: buildDiff(expectedTokens, detectedTokens) };
  }

  const distance = weightedEditDistance(expectedTokens, detectedTokens);
  const longest = Math.max(expectedTokens.length, detectedTokens.length, 1);
  const score = Math.max(0, Math.min(1, 1 - distance / longest));
  return { score, diff: buildDiff(expectedTokens, detectedTokens) };
}

function wordToPhonemes(input: string) {
  let word = input;
  const tokens: string[] = [];

  for (const [pattern, replacement] of digraphs) {
    word = word.replace(pattern, ` ${replacement} `);
  }

  for (const chunk of word.split(/\s+/).filter(Boolean)) {
    if (/^[A-Z ]+$/.test(chunk)) {
      tokens.push(...chunk.split(/\s+/).filter(Boolean));
      continue;
    }

    for (const char of chunk) {
      const token = letters[char];
      if (token) tokens.push(...token.split(" "));
    }
  }

  return collapseRepeats(tokens.filter((token) => token !== "HH"));
}

function collapseRepeats(tokens: string[]) {
  return tokens.filter((token, index) => index === 0 || token !== tokens[index - 1]);
}

function weightedEditDistance(a: string[], b: string[]) {
  const dp = Array.from({ length: a.length + 1 }, () => Array<number>(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i += 1) dp[i][0] = i;
  for (let j = 0; j <= b.length; j += 1) dp[0][j] = j;

  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      const substitution = phonemeCost(a[i - 1], b[j - 1]);
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + substitution);
    }
  }

  return dp[a.length][b.length];
}

function phonemeCost(a: string, b: string) {
  if (a === b) return 0;
  if (equivalentGroups.some((group) => group.has(a) && group.has(b))) return 0.35;
  return 1;
}

function buildDiff(expected: string[], detected: string[]) {
  const max = Math.max(expected.length, detected.length);
  const diff: PhonemeDiff = [];
  for (let index = 0; index < max; index += 1) {
    const left = expected[index] ?? "-";
    const right = detected[index] ?? "-";
    if (phonemeCost(left, right) > 0) {
      diff.push({ position: index + 1, expected: left, detected: right });
    }
    if (diff.length >= 8) break;
  }
  return diff;
}
