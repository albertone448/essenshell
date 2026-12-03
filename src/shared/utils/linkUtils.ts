export interface TextSegment {
  text: string;
  href: string | null;
}

const URL_REGEX = /(?:https?:\/\/|www\.)[^\s<>()]+/gi;
const TRAILING_PUNCTUATION_REGEX = /[.,;:!?)\]]+$/;

/**
 * Splits plain text into alternating plain text and clickable URL segments.
 * Strips common trailing sentence punctuation from URLs and normalizes `www.` links to `https://`.
 */
export function parseTextSegments(input: string): TextSegment[] {
  if (!input) {
    return [];
  }

  const segments: TextSegment[] = [];
  let lastIndex = 0;

  for (const match of input.matchAll(URL_REGEX)) {
    const rawMatch = match[0];
    const startIndex = match.index ?? 0;

    if (startIndex > lastIndex) {
      segments.push({ text: input.slice(lastIndex, startIndex), href: null });
    }

    const trimmed = rawMatch.replace(TRAILING_PUNCTUATION_REGEX, '');

    if (trimmed) {
      const href = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
      segments.push({ text: trimmed, href });
      lastIndex = startIndex + trimmed.length;
    } else {
      lastIndex = startIndex + rawMatch.length;
    }
  }

  if (lastIndex < input.length) {
    segments.push({ text: input.slice(lastIndex), href: null });
  }

  return segments;
}
