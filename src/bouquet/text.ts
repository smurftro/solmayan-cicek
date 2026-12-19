const COMBINING_OR_CONTROL_REGEX = /[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;

// Supports all Unicode letters (Turkish, French, Spanish, German, Swedish, Polish, etc.), digits & punctuation,
// while excluding emojis so petal glyph weaving remains crisp and readable.
const SUPPORTED_GLYPH_REGEX = /^[\p{L}\p{N}.,!?:;'"’·*+~/-]$/u;

/**
 * Normalizes Turkish & Latin input safely:
 * 1. NFC Unicode composition (fixes decomposed g + breve -> ğ)
 * 2. Strips invisible zero-width and bidi control characters
 * 3. Collapses whitespace
 */
export function normalizeTurkishText(input: string): string {
  return input
    .normalize('NFC')
    .replace(COMBINING_OR_CONTROL_REGEX, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Locale-aware lowercase specifically preserving Turkish İ -> i and I -> ı.
 */
export function toTurkishLower(input: string): string {
  return normalizeTurkishText(input).toLocaleLowerCase('tr-TR');
}

/**
 * Locale-aware uppercase specifically preserving Turkish i -> İ and ı -> I.
 */
export function toTurkishUpper(input: string): string {
  return normalizeTurkishText(input).toLocaleUpperCase('tr-TR');
}

/**
 * Splits normalized text into supported visual graphemes for ASCII petal weaving,
 * skipping unsupported emojis/scripts cleanly without corrupting surrogate pairs.
 */
export function extractSupportedGraphemes(input: string): string[] {
  const cleaned = normalizeTurkishText(input);
  if (!cleaned) {
    return [];
  }

  const segmenter = new Intl.Segmenter('tr-TR', { granularity: 'grapheme' });
  const result: string[] = [];

  for (const seg of segmenter.segment(cleaned)) {
    const ch = seg.segment;
    if (ch === ' ') {
      result.push('·');
    } else if (SUPPORTED_GLYPH_REGEX.test(ch)) {
      result.push(ch);
    }
  }

  return result;
}

/**
 * Builds a repeating reading-row character stream from a list of words,
 * separated by middle dots (`·`) so words remain distinct when zoomed in.
 */
export function buildWordStream(words: readonly string[], customText?: string): string[] {
  if (customText) {
    const customChars = extractSupportedGraphemes(toTurkishLower(customText));
    if (customChars.length >= 2) {
      return [...customChars, '·'];
    }
  }

  const joined = words
    .map((w) => toTurkishLower(w))
    .filter((w) => w.length > 0)
    .join(' ');

  const chars = extractSupportedGraphemes(joined);
  if (chars.length === 0) {
    return ['*', '·'];
  }
  return [...chars, '·'];
}

/**
 * Deterministic 32-bit PRNG (Mulberry32). Math.random is never used.
 */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
