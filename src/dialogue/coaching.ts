export interface TranscriptLine {
  speaker: "player" | "supervisor";
  text: string;
}

export interface CoachingTip {
  /** A sentence the player actually said. */
  original: string;
  suggestion: string;
}

interface RewriteRule {
  score: number;
  match: RegExp;
  rewrite: (sentence: string, match: RegExpMatchArray) => string;
}

const RULES: RewriteRule[] = [
  {
    score: 3,
    match: /\bi want move\b/i,
    rewrite: (sentence) => sentence.replace(/\bi want move\b/i, "I'd like to move"),
  },
  {
    score: 3,
    match: /^sorry, i meant (.+)\.$/i,
    rewrite: (_sentence, match) => `I gave you the wrong time. I meant ${match[1]}.`,
  },
  {
    score: 2,
    match: /^please move my saturday shift to (.+)$/i,
    rewrite: (_sentence, match) => `Could I move my Saturday shift to ${match[1]}`,
  },
  {
    score: 2,
    match: /^no, that time doesn't work for me\.$/i,
    rewrite: () => "That time doesn't work for me. Could we look at another time?",
  },
  {
    score: 2,
    match: /^maybe\. i'll think about it\.$/i,
    rewrite: () => "I need a little time to think about it. I'll call you back to confirm.",
  },
  {
    score: 1,
    match: /^i need to change my saturday shift\.$/i,
    rewrite: () => "I'd like to change my Saturday shift, please.",
  },
];

/**
 * Pick one real player sentence and offer more natural wording.
 * This is not a pronunciation score.
 */
export function suggestMoreNatural(transcript: readonly TranscriptLine[]): CoachingTip {
  const playerLines = transcript
    .filter((line) => line.speaker === "player")
    .map((line) => line.text)
    .filter((text) => !/^(goodbye|bye)\.?$/i.test(text.trim()));

  let best: { index: number; score: number; suggestion: string } | null = null;
  for (let index = 0; index < playerLines.length; index += 1) {
    const sentence = playerLines[index] ?? "";
    for (const rule of RULES) {
      const match = sentence.match(rule.match);
      if (!match) continue;
      const suggestion = rule.rewrite(sentence, match).trim();
      if (!suggestion || suggestion === sentence.trim()) continue;
      if (!best || rule.score > best.score || (rule.score === best.score && index < best.index)) {
        best = { index, score: rule.score, suggestion };
      }
    }
  }

  if (best) {
    return { original: playerLines[best.index] ?? "", suggestion: best.suggestion };
  }

  const fallback = playerLines[0];
  if (!fallback) {
    return {
      original: "",
      suggestion: "I'd like to move my Saturday shift to Sunday, please.",
    };
  }
  if (fallback.endsWith("?")) {
    return { original: fallback, suggestion: fallback.replace(/\?$/, ", please?") };
  }
  return {
    original: fallback,
    suggestion: fallback.endsWith(".") ? fallback.replace(/\.$/, ", please.") : `${fallback}, please.`,
  };
}
