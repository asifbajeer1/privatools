// Canonical decimal components let equivalent spellings compare exactly,
// without converting source digits to a binary floating-point value.
function decimalParts(literal: string): string {
  const [mantissa, exponent = '0'] = literal.toLowerCase().split('e');
  const [whole, fraction = ''] = mantissa.replace('-', '').split('.');
  const digits = (whole + fraction).replace(/^0+/, '');
  if (!digits) return mantissa.startsWith('-') ? '-0' : '0';
  let end = digits.length;
  while (digits[end - 1] === '0') end -= 1;
  const significant = digits.slice(0, end);
  const power = Number(exponent) - fraction.length + digits.length - significant.length;
  return `${mantissa.startsWith('-') ? '-' : ''}${significant}e${power}`;
}

export function parseValidatedJson(input: string): unknown {
  // Native parsing validates syntax. Check the source tokens before using
  // the value because native parsing can already have discarded information.
  const value: unknown = JSON.parse(input);
  const tokens = input.matchAll(/"(?:[^"\\]|\\[\s\S])*"|-?\d+(?:\.\d+)?(?:[Ee][+-]?\d+)?|true|false|null|[{}\[\],:]/g);
  const containers: Array<Set<string> | null> = [];
  let previous: RegExpMatchArray | undefined;

  for (const token of tokens) {
    const literal = token[0];
    const position = (token.index ?? 0) + 1;
    if (containers.length >= 128 && (literal === '{' || literal === '[')) {
      throw new Error('JSON nesting is limited to 128 levels.');
    }
    if (literal === '{') containers.push(new Set());
    if (literal === '[') containers.push(null);
    if (literal === '}' || literal === ']') containers.pop();
    if (literal === ':' && previous) {
      const keys = containers.at(-1)!;
      const key: string = JSON.parse(previous[0]);
      if (keys.has(key)) {
        throw new Error(`Repeated object key at character ${(previous.index ?? 0) + 1}. Give each key in the object a unique name.`);
      }
      keys.add(key);
    }
    if (/^[-\d]/.test(literal)) {
      const number = Number(literal);
      if (!Number.isFinite(number) || decimalParts(literal) !== decimalParts(String(number))) {
        throw new Error(`Number at character ${position} cannot be converted without changing its value. Use a JSON string to preserve it.`);
      }
    }
    previous = token;
  }
  return value;
}
