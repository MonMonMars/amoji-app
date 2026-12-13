'use client';
// J-116 — THE important button: one designed control for select Back, select
// START/Change, and every popup Close. The owner asked for the same styled,
// coloured, shaded button with a real icon and a press-down state, because the
// important controls had drifted into three different hand-rolled shapes.
//
// This component is deliberately the only place those controls are built:
//   • a real <button> with an accessible name (`aria-label`),
//   • a proper SVG icon chosen by role (back / confirm / close / exit),
//   • one shared `.important-btn` treatment (coloured gradient, inset shading,
//     outer drop shadow) in globals.css,
//   • a genuine `:active` press (translate + inset shadow), not a colour swap,
//   • `prefers-reduced-motion` keeps the press instant and still visible.
import type { ButtonHTMLAttributes, CSSProperties, ReactNode, Ref } from 'react';

export type ImportantIcon = 'back' | 'confirm' | 'close' | 'exit';
export type ImportantVariant = 'confirm' | 'back' | 'close';
export type ImportantSize = 'sm' | 'md' | 'lg';

const VARIANT_ACCENT: Record<ImportantVariant, string> = {
  confirm: '#f9a8d4',
  back: '#93c5fd',
  close: '#fca5a5',
};

function Icon({ name }: { name: ImportantIcon }) {
  const common = { fill: 'none', 'aria-hidden': true } as const;
  if (name === 'back') {
    return (
      <svg viewBox="0 0 24 24" {...common}>
        <path d="M14.5 5 7.5 12l7 7" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M8 12h10" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    );
  }
  if (name === 'close') {
    return (
      <svg viewBox="0 0 24 24" {...common}>
        <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
      </svg>
    );
  }
  if (name === 'exit') {
    return (
      <svg viewBox="0 0 24 24" {...common}>
        <path d="M10 5H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h4" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M14 8l4 4-4 4M18 12H9" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" {...common}>
      <path d="M5 12.5l4.4 4.4L19 6.9" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export interface ImportantButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'aria-label' | 'className' | 'style'> {
  'aria-label': string;
  icon: ImportantIcon;
  /** Visible label. Omit for an icon-only Close. */
  children?: ReactNode;
  variant?: ImportantVariant;
  size?: ImportantSize;
  /** Card/accent colour for the confirm face; variants have their own default. */
  accent?: string;
  className?: string;
  style?: CSSProperties;
  ref?: Ref<HTMLButtonElement>;
}

export default function ImportantButton({
  'aria-label': ariaLabel,
  icon,
  children,
  variant = 'confirm',
  size = 'md',
  accent,
  className = '',
  style,
  type = 'button',
  ref,
  ...rest
}: ImportantButtonProps) {
  return (
    <button
      {...rest}
      ref={ref}
      type={type}
      aria-label={ariaLabel}
      className={`important-btn important-btn--${variant} important-btn--${size} ${className}`}
      style={{ '--imp-accent': accent ?? VARIANT_ACCENT[variant], ...style } as CSSProperties}
    >
      <Icon name={icon} />
      {children ? <span className="important-btn__label">{children}</span> : null}
    </button>
  );
}
