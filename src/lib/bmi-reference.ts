export const heightUnits = { cm: 'cm', m: 'm', in: 'in', ft: 'ft + in' };
export const weightUnits = { kg: 'kg', lb: 'lb' };
export type HeightUnit = keyof typeof heightUnits;
export type WeightUnit = keyof typeof weightUnits;

const metersPerInch = 0.0254;
const kilogramsPerPound = 0.45359237;
const heightFactors = { cm: 0.01, m: 1, in: metersPerInch };
const weightFactors = { kg: 1, lb: kilogramsPerPound };
export const heightLimits = { min: 0.5, max: 3 };
export const weightLimits = { min: 10, max: 700 };

export const bmiCategories = [
  { name: 'Underweight', limit: 18.5, range: 'Below 18.5' },
  { name: 'Healthy weight', limit: 25, range: '18.5 to below 25' },
  { name: 'Overweight', limit: 30, range: '25 to below 30' },
  { name: 'Obesity', limit: Infinity, range: '30 and above' },
];

export function bmiCategory(value: number) {
  return bmiCategories.find((category) => value < category.limit)!;
}

export function displayBmi(value: number): string {
  const category = bmiCategory(value);
  for (const digits of [1, 2, 3]) {
    const rounded = value.toFixed(digits);
    if (bmiCategory(Number(rounded)) === category) return rounded;
  }
  return String(value);
}

export function displayMeasurement(value: number): string {
  return String(Number(value.toFixed(5)));
}

export function toMeters(value: string, unit: HeightUnit, inches: string): number | null {
  if (!value) return null;
  const amount = Number(value);
  if (unit !== 'ft') return amount * heightFactors[unit];
  const remainder = Number(inches);
  if (!Number.isInteger(amount) || amount < 0 || !Number.isFinite(remainder) || remainder < 0 || remainder >= 12) return NaN;
  return (amount * 12 + remainder) * metersPerInch;
}

export function fromMeters(meters: number, unit: HeightUnit): [string, string] {
  if (unit !== 'ft') return [displayMeasurement(meters / heightFactors[unit]), ''];
  const inches = Number(displayMeasurement(meters / metersPerInch));
  const feet = Math.floor(inches / 12);
  return [String(feet), displayMeasurement(inches - feet * 12)];
}

export function toKilograms(value: string, unit: WeightUnit): number | null {
  return value ? Number(value) * weightFactors[unit] : null;
}

export function fromKilograms(kilograms: number, unit: WeightUnit): number {
  return kilograms / weightFactors[unit];
}
