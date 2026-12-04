import React, { useId } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { getCategoryAccent, ToolIcon } from '../../lib/tool-icons';
import type { ProductTool } from '../../lib/product-tools';

type ButtonVariant = 'primary' | 'secondary' | 'lime' | 'ghost' | 'danger';

export function Button({
  variant = 'primary',
  className = '',
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
}) {
  const variants: Record<ButtonVariant, string> = {
    primary:
      'bg-[#2563EB] hover:bg-[#1D4ED8] text-white border border-transparent shadow-sm disabled:bg-slate-200 disabled:text-slate-500',
    secondary:
      'bg-white hover:bg-slate-50 text-[#0F1E36] border border-slate-300 hover:border-slate-400 disabled:opacity-50',
    lime:
      'bg-[#D9F27A] hover:bg-[#E4FB8E] text-[#0F1E36] border border-[#C7E55C] font-semibold shadow-sm',
    ghost:
      'bg-transparent hover:bg-slate-100 text-slate-700 border border-transparent',
    danger:
      'bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200',
  };

  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors duration-150 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] disabled:cursor-not-allowed ${variants[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

export function Card({
  className = '',
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`bg-white rounded-2xl border border-slate-200/90 shadow-[0_1px_3px_rgba(15,30,54,0.05)] ${className}`}
    >
      {children}
    </div>
  );
}

export function ToolCard({
  tool,
  showCategory = false,
  outcome,
  displayTitle,
  isDirectoryCard = false,
}: {
  tool: ProductTool;
  showCategory?: boolean;
  outcome?: string;
  displayTitle?: string;
  isDirectoryCard?: boolean;
}) {
  const titleId = useId();
  const descId = useId();
  const accent = getCategoryAccent(tool.category);
  return (
    <Link
      href={tool.href}
      aria-labelledby={titleId}
      aria-describedby={descId}
      className={`${isDirectoryCard ? 'tool-row ' : ''}group flex flex-col justify-between bg-white rounded-2xl border border-slate-200/90 p-5 shadow-[0_1px_2px_rgba(15,30,54,0.04)] hover:shadow-md ${accent.borderHover} transition-all duration-150 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]`}
    >
      <div>
        <div className="flex items-start justify-between gap-3 mb-4">
          <div
            className={`w-10 h-10 rounded-xl ${accent.iconBg} ${accent.iconText} flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-[1.03]`}
          >
            <ToolIcon href={tool.href} category={tool.category} className="w-5 h-5" />
          </div>
          {showCategory && (
            <span
              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${accent.badgeBg} ${accent.badgeText}`}
            >
              {tool.category}
            </span>
          )}
        </div>

        <h4
          id={titleId}
          className={`${
            isDirectoryCard ? 'tool-name ' : ''
          }text-base font-semibold tracking-tight text-[#0F1E36] group-hover:text-[#2563EB] group-hover:underline underline-offset-4 transition-colors`}
        >
          {displayTitle ?? tool.title}
        </h4>
        <p id={descId} className="mt-1.5 text-sm text-slate-600 leading-relaxed">
          {outcome ?? tool.description}
        </p>
      </div>

      <div
        aria-hidden="true"
        className="mt-5 pt-3.5 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-[#2563EB]"
      >
        <span>{tool.action}</span>
        <ArrowRight
          className="w-4 h-4 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5"
          strokeWidth={1.75}
        />
      </div>
    </Link>
  );
}
