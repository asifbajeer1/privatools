import React from 'react';
import {
  AlignLeft,
  ArrowRightLeft,
  BadgePercent,
  Binary,
  Braces,
  Calculator,
  Calendar,
  CaseSensitive,
  Code2,
  Columns3,
  Combine,
  CopyMinus,
  Crop,
  Eraser,
  FileImage,
  FileMinus,
  FileOutput,
  FileSpreadsheet,
  FileText,
  Filter,
  Fingerprint,
  GitCompareArrows,
  Image as ImageIcon,
  Link2,
  Maximize2,
  Minimize2,
  Percent,
  Pilcrow,
  RefreshCw,
  RotateCw,
  Ruler,
  Scale,
  Scissors,
  Table2,
  Type,
  type LucideIcon,
} from 'lucide-react';

export type CategoryAccent = {
  badgeBg: string;
  badgeText: string;
  iconBg: string;
  iconText: string;
  borderHover: string;
  headerTint: string;
  dotColor: string;
};

export const categoryAccents: Record<string, CategoryAccent> = {
  'PDF tools': {
    badgeBg: 'bg-blue-50',
    badgeText: 'text-blue-700',
    iconBg: 'bg-blue-50',
    iconText: 'text-blue-600',
    borderHover: 'hover:border-blue-300',
    headerTint: 'border-blue-100 bg-blue-50/40',
    dotColor: 'bg-blue-600',
  },
  'Image tools': {
    badgeBg: 'bg-emerald-50',
    badgeText: 'text-emerald-700',
    iconBg: 'bg-emerald-50',
    iconText: 'text-emerald-600',
    borderHover: 'hover:border-emerald-300',
    headerTint: 'border-emerald-100 bg-emerald-50/40',
    dotColor: 'bg-emerald-600',
  },
  'Text tools': {
    badgeBg: 'bg-indigo-50',
    badgeText: 'text-indigo-700',
    iconBg: 'bg-indigo-50',
    iconText: 'text-indigo-600',
    borderHover: 'hover:border-indigo-300',
    headerTint: 'border-indigo-100 bg-indigo-50/40',
    dotColor: 'bg-indigo-600',
  },
  'Excel & data': {
    badgeBg: 'bg-lime-100',
    badgeText: 'text-lime-900',
    iconBg: 'bg-lime-100',
    iconText: 'text-lime-800',
    borderHover: 'hover:border-lime-400',
    headerTint: 'border-lime-200 bg-lime-50/60',
    dotColor: 'bg-lime-700',
  },
  Calculators: {
    badgeBg: 'bg-amber-50',
    badgeText: 'text-amber-800',
    iconBg: 'bg-amber-50',
    iconText: 'text-amber-700',
    borderHover: 'hover:border-amber-300',
    headerTint: 'border-amber-100 bg-amber-50/40',
    dotColor: 'bg-amber-600',
  },
  'Developer tools': {
    badgeBg: 'bg-slate-100',
    badgeText: 'text-slate-800',
    iconBg: 'bg-slate-100',
    iconText: 'text-slate-700',
    borderHover: 'hover:border-slate-400',
    headerTint: 'border-slate-200 bg-slate-100/60',
    dotColor: 'bg-slate-700',
  },
};

export const categoryLucideIcons: Record<string, LucideIcon> = {
  'PDF tools': FileText,
  'Image tools': ImageIcon,
  'Text tools': Type,
  'Excel & data': Table2,
  Calculators: Calculator,
  'Developer tools': Code2,
};

export const toolLucideIcons: Record<string, LucideIcon> = {
  // PDF tools (6)
  '/pdf/merge': Combine,
  '/pdf/split': Scissors,
  '/pdf/rotate': RotateCw,
  '/pdf/extract-pages': FileOutput,
  '/pdf/delete-pages': FileMinus,
  '/pdf/jpg-to-pdf': FileImage,
  // Image tools (4)
  '/image/compress': Minimize2,
  '/image/resize': Maximize2,
  '/image/convert': RefreshCw,
  '/image/crop': Crop,
  // Text tools (6)
  '/text/word-counter': AlignLeft,
  '/text/case-converter': CaseSensitive,
  '/text/text-cleaner': Eraser,
  '/text/compare': GitCompareArrows,
  '/text/json-formatter': Braces,
  '/text/lorem-ipsum': Pilcrow,
  // Excel & data (5)
  '/excel/csv-cleaner': Filter,
  '/excel/csv-to-json': FileSpreadsheet,
  '/excel/json-to-csv': ArrowRightLeft,
  '/excel/duplicate-rows': CopyMinus,
  '/excel/formatter': Columns3,
  // Calculators (5)
  '/calculators/percentage': Percent,
  '/calculators/discount': BadgePercent,
  '/calculators/age': Calendar,
  '/calculators/bmi': Scale,
  '/calculators/unit-converter': Ruler,
  // Developer tools (3)
  '/developer/url-encoder': Link2,
  '/developer/base64': Binary,
  '/developer/uuid': Fingerprint,
};

export function getCategoryAccent(category: string): CategoryAccent {
  return categoryAccents[category] ?? categoryAccents['Developer tools'];
}

export function CategoryIcon({
  category,
  className = 'w-5 h-5',
  strokeWidth = 1.75,
}: {
  category: string;
  className?: string;
  strokeWidth?: number;
}) {
  const Icon = categoryLucideIcons[category] ?? FileText;
  return <Icon className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
}

export function ToolIcon({
  href,
  category,
  className = 'w-5 h-5',
  strokeWidth = 1.75,
}: {
  href: string;
  category?: string;
  className?: string;
  strokeWidth?: number;
}) {
  const Icon = toolLucideIcons[href] ?? (category ? categoryLucideIcons[category] : undefined) ?? FileText;
  return <Icon className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
}
