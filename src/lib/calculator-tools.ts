export function discountPrice(price: number, discountPercent: number): { finalPrice: number; savings: number } {
  if (!Number.isFinite(price) || price < 0) throw new Error('Enter a valid price of zero or more.');
  if (!Number.isFinite(discountPercent) || discountPercent < 0 || discountPercent > 100) throw new Error('Discount must be between 0 and 100%.');
  const savings = price * discountPercent / 100;
  return { savings, finalPrice: price - savings };
}

function utcDate(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) throw new Error('Choose a valid date.');
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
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
    const day = Math.min(date.getUTCDate(), new Date(Date.UTC(year, month + 1, 0)).getUTCDate());
    return new Date(Date.UTC(year, month, day));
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
  return weightKg / (meters * meters);
}

export type UnitKind = 'length' | 'weight' | 'temperature';
const linearUnits: Record<Exclude<UnitKind, 'temperature'>, Record<string, number>> = {
  length: { meters: 1, kilometers: 1000, centimeters: 0.01, millimeters: 0.001, miles: 1609.344, feet: 0.3048, inches: 0.0254 },
  weight: { kilograms: 1, grams: 0.001, milligrams: 0.000001, pounds: 0.45359237, ounces: 0.028349523125 },
};
export function convertUnit(value: number, kind: UnitKind, from: string, to: string): number {
  if (!Number.isFinite(value)) throw new Error('Enter a valid number.');
  if (kind === 'temperature') {
    const toC = (n: number, unit: string) => unit === 'fahrenheit' ? (n - 32) * 5 / 9 : unit === 'kelvin' ? n - 273.15 : n;
    const fromC = (n: number, unit: string) => unit === 'fahrenheit' ? n * 9 / 5 + 32 : unit === 'kelvin' ? n + 273.15 : n;
    if (!['celsius', 'fahrenheit', 'kelvin'].includes(from) || !['celsius', 'fahrenheit', 'kelvin'].includes(to)) throw new Error('Choose valid temperature units.');
    const result = fromC(toC(value, from), to);
    if (to === 'kelvin' && result < 0) throw new Error('Temperatures below absolute zero are not valid.');
    return result;
  }
  if (value < 0) throw new Error('Length and weight values cannot be negative.');
  const table = linearUnits[kind];
  if (!(from in table) || !(to in table)) throw new Error('Choose units from the selected category.');
  return value * table[from] / table[to];
}
