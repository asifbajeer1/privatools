function decimalRatio(value: number | string): [bigint, bigint] | null {
  const text = String(value);
  const match = /^([+-]?)(\d+(?:\.\d*)?|\.\d+)(?:e([+-]?\d+))?$/i.exec(text);
  if (!match) return null;
  const [, sign, mantissa, exponent = '0'] = match;
  const [whole, fraction = ''] = mantissa.split('.');
  const power = Number(exponent) - fraction.length;
  // Bound BigInt allocation before converting text supplied by the input.
  if (whole.length + fraction.length > 400 || Math.abs(power) > 800) return null;
  const digits = BigInt(whole + fraction) * (sign === '-' ? -BigInt(1) : BigInt(1));
  return power < 0 ? [digits, BigInt(10) ** BigInt(-power)] : [digits * BigInt(10) ** BigInt(power), BigInt(1)];
}

function roundHalfUp(numerator: bigint, denominator: bigint): bigint {
  return (BigInt(2) * numerator + denominator) / (BigInt(2) * denominator);
}

export function discountPrice(price: number | string, discountPercent: number | string): { finalPrice: number; savings: number } {
  const priceRatio = decimalRatio(price);
  const discountRatio = decimalRatio(discountPercent);
  if (!priceRatio || priceRatio[0] < BigInt(0)) throw new Error('Enter a valid price of zero or more.');
  if (!discountRatio || discountRatio[0] < BigInt(0) || discountRatio[0] > BigInt(100) * discountRatio[1]) {
    throw new Error('Discount must be between 0 and 100%.');
  }
  const [amount, amountScale] = priceRatio;
  const cents = roundHalfUp(amount * BigInt(100), amountScale);
  // Leave enough Number precision for distinct cent amounts after conversion.
  if (cents > BigInt(2) ** BigInt(52)) throw new Error('Enter a smaller price to keep the result accurate to the cent.');
  const [discount, discountScale] = discountRatio;
  const savings = roundHalfUp(cents * discount, BigInt(100) * discountScale);
  return { savings: Number(savings) / 100, finalPrice: Number(cents - savings) / 100 };
}

function makeUtcDate(year: number, month: number, day: number): Date {
  const date = new Date(0);
  // Date.UTC interprets years 0–99 as 1900–1999.
  date.setUTCFullYear(year, month, day);
  return date;
}

function utcDate(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match || match[1] === '0000') throw new Error('Choose a valid date.');
  const date = makeUtcDate(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (date.toISOString().slice(0, 10) !== value) throw new Error('Choose a valid calendar date.');
  return date;
}

export function calculateAge(birthDate: string, asOfDate: string): { years: number; months: number; days: number } {
  const birth = utcDate(birthDate);
  const asOf = utcDate(asOfDate);
  if (birth > asOf) throw new Error('Birth date must be on or before the comparison date.');
  const addMonthsClamped = (date: Date, count: number) => {
    const monthIndex = date.getUTCFullYear() * 12 + date.getUTCMonth() + count;
    const year = Math.floor(monthIndex / 12);
    const month = monthIndex % 12;
    const day = Math.min(date.getUTCDate(), makeUtcDate(year, month + 1, 0).getUTCDate());
    return makeUtcDate(year, month, day);
  };
  let years = asOf.getUTCFullYear() - birth.getUTCFullYear();
  while (addMonthsClamped(birth, years * 12) > asOf) years -= 1;
  const yearAnchor = addMonthsClamped(birth, years * 12);
  let months = (asOf.getUTCFullYear() - yearAnchor.getUTCFullYear()) * 12 + asOf.getUTCMonth() - yearAnchor.getUTCMonth();
  while (addMonthsClamped(yearAnchor, months) > asOf) months -= 1;
  const monthAnchor = addMonthsClamped(yearAnchor, months);
  const days = Math.round((asOf.getTime() - monthAnchor.getTime()) / 86_400_000);
  return { years, months, days };
}

export function calculateBmi(weightKg: number, heightCm: number): number {
  if (!Number.isFinite(weightKg) || weightKg <= 0) throw new Error('Enter a weight greater than zero.');
  if (!Number.isFinite(heightCm) || heightCm <= 0) throw new Error('Enter a height greater than zero.');
  const meters = heightCm / 100;
  const squaredHeight = meters * meters;
  // Squaring into the subnormal range can lose much of the height's precision.
  const result = squaredHeight >= 2 ** -1022 && Number.isFinite(squaredHeight)
    ? weightKg / squaredHeight
    : weightKg / meters / meters;
  if (!Number.isFinite(result) || result <= 0) throw new Error('These measurements are outside the supported calculation range. Check the weight and height.');
  return result;
}

export function percentageOf(percent: number, total: number): number {
  const product = percent * total;
  return Number.isFinite(product) ? product / 100 : (percent / 100) * total;
}

export function percentageChange(original: number, revised: number): number {
  const difference = revised - original;
  return (Number.isFinite(difference) ? difference / original : revised / original - 1) * 100;
}

export type UnitKind = 'length' | 'weight' | 'temperature';
const linearUnits: Record<Exclude<UnitKind, 'temperature'>, Record<string, number>> = {
  length: { meters: 1, kilometers: 1000, centimeters: 0.01, millimeters: 0.001, miles: 1609.344, feet: 0.3048, inches: 0.0254 },
  weight: { kilograms: 1, grams: 0.001, milligrams: 0.000001, pounds: 0.45359237, ounces: 0.028349523125 },
};
export function convertUnit(value: number, kind: UnitKind, from: string, to: string): number {
  if (!Number.isFinite(value)) throw new Error('Enter a valid number.');
  let result: number;
  if (kind === 'temperature') {
    const minimum: Record<string, number> = { celsius: -273.15, fahrenheit: -459.67, kelvin: 0 };
    if (!Object.hasOwn(minimum, from) || !Object.hasOwn(minimum, to)) throw new Error('Choose valid temperature units.');
    if (value < minimum[from]) throw new Error('Temperatures below absolute zero are not valid.');
    if (from === to) return value;
    if (value === minimum[from]) return minimum[to];
    const celsius = from === 'fahrenheit' ? (value - 32) * (5 / 9) : from === 'kelvin' ? value - 273.15 : value;
    result = to === 'fahrenheit' ? celsius * (9 / 5) + 32 : to === 'kelvin' ? celsius + 273.15 : celsius;
    result = Math.max(minimum[to], result);
  } else {
    if (value < 0) throw new Error('Length and weight values cannot be negative.');
    const table = linearUnits[kind];
    if (!Object.hasOwn(table, from) || !Object.hasOwn(table, to)) throw new Error('Choose units from the selected category.');
    result = value * (table[from] / table[to]);
    if (result === 0 && value > 0) throw new Error('The converted value is too small to represent.');
  }
  if (!Number.isFinite(result)) throw new Error('The converted value is outside the supported numeric range.');
  return result;
}
