export function countWords(text: string): number {
  if (!text.trim()) return 0;
  let count = 0;
  for (const segment of new Intl.Segmenter(undefined, { granularity: 'word' }).segment(text)) {
    if (segment.isWordLike) count += 1;
  }
  return count;
}

export function countCharacters(text: string): number {
  let count = 0;
  for (const _segment of new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)) count += 1;
  return count;
}

export function countLines(text: string): number {
  if (!text) return 0;
  let count = 1;
  for (const _separator of text.matchAll(/\r\n|[\n\r\u2028\u2029]/gu)) count += 1;
  return count;
}

export function countCharactersWithoutWhitespace(text: string): number {
  let count = 0;
  for (const segment of new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)) {
    if (!/^\s+$/u.test(segment.segment)) count += 1;
  }
  return count;
}

export function countParagraphs(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  let count = 1;
  for (const _boundary of trimmed.matchAll(/\n\s*\n+/gu)) count += 1;
  return count;
}

export function countSentences(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  let count = 0;
  for (const segment of trimmed.matchAll(/[^.!?。！？]+/gu)) {
    if (segment[0].trim()) count += 1;
  }
  return count;
}
export type TextMetrics = {
  words: number;
  characters: number;
  charactersNoSpaces: number;
  lines: number;
  paragraphs: number;
  sentences: number;
  readingTime: number;
};


export function calculateTextMetrics(text: string): TextMetrics {
  const words = countWords(text);
  return {
    words,
    characters: countCharacters(text),
    charactersNoSpaces: countCharactersWithoutWhitespace(text),
    lines: countLines(text),
    paragraphs: countParagraphs(text),
    sentences: countSentences(text),
    readingTime: Math.ceil(words / 200),
  };
}
