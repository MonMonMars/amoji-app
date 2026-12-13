'use client';
/**
 * IMPORTANT ACTIONS — one button system for consequential controls.
 *
 * Owner, 2026-12-13 (verbatim):
 * 「the character selection page, the back on top and confirm button on bottom,
 *   both are very important buttons, please unify the style of these important
 *   button, use a more detail graphic designed button and in colored button with
 *   shading and proper icon. and add press down effect when press on it. so do
 *   all important confirm button, exist button, close pop up button. etc.」
 *
 * WHAT BELONGS HERE — only an action that moves the user somewhere, commits a
 * choice, or dismisses a blocking surface:
 *   primary — confirm / start / submit / accept
 *   back    — leave a board or screen (the "exit" control)
 *   danger  — a destructive exit / discard
 *   close   — dismiss a popup or sheet (the X)
 *
 * WHAT DOES NOT BELONG HERE — chips, toggles, rail items, cards, filters and
 * voice buttons. Those keep `.ui-btn` / `.ui-card`; the owner asked for a
 * distinct class for important actions, not a repaint of every control.
 *
 * The visual craft lives in `app/globals.css` under `.important-btn`: a
 * coloured fill, top gloss, inner bevel and a solid extruded bottom edge that
 * collapses on press (a real 3 px depression). `prefers-reduced-motion` keeps
 * the pressed state but drops the travel. Every button is at least 44 × 44 px
 * with `touch-action: manipulation`, and the pressed attribute is wired from
 * pointer AND keyboard events so the state is never CSS-only.
 *
 * If you are about to hand-roll another <button> for a confirm / back / close,
 * use this component instead. `tests/important-buttons.test.tsx` pins that.
 */
import {
  forwardRef,
  useEffect,
  useState,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';

/** The four important-action variants. */
export type ImportantActionVariant = 'primary' | 'back' | 'danger' | 'close';

/** Icons that already exist in the house language (inline 24 px stroke SVGs). */
export type ImportantActionIcon = 'back' | 'check' | 'close' | 'exit';

export const IMPORTANT_ACTION_VARIANTS: readonly ImportantActionVariant[] = [
  'primary',
  'back',
  'danger',
  'close',
] as const;

/** The glyph each variant gets when the caller does not override it. */
export const IMPORTANT_DEFAULT_ICON: Record<ImportantActionVariant, ImportantActionIcon | null> = {
  primary: 'check',
  back: 'back',
  danger: 'exit',
  close: 'close',
};

/** Phases the press state machine understands. */
export type ImportantPressPhase =
  | 'down'
  | 'up'
  | 'leave'
  | 'cancel'
  | 'blur'
  | 'key-down'
  | 'key-up';

/**
 * The whole press rule, in one pure place so it is testable without a DOM.
 *
 * A disabled button never presses. Pointer down / key down press it; every
 * release path clears it. This is the state the component renders as
 * `data-pressed`, which CSS uses together with `:active`.
 */
export function nextImportantPressed(
  current: boolean,
  phase: ImportantPressPhase,
  disabled = false,
): boolean {
  if (disabled) return false;
  switch (phase) {
    case 'down':
    case 'key-down':
      return true;
    case 'up':
    case 'leave':
    case 'cancel':
    case 'blur':
    case 'key-up':
      return false;
    default:
      return current;
  }
}

function ImportantGlyph({ name }: { name: ImportantActionIcon }) {
  const common = {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2.4,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className: 'important-btn__icon',
    'aria-hidden': true,
    focusable: 'false' as const,
  };
  switch (name) {
    case 'back':
      return (
        <svg {...common}>
          <path d="M15 18l-6-6 6-6" />
          <path d="M9 12h10" />
        </svg>
      );
    case 'check':
      return (
        <svg {...common}>
          <path d="M4.5 12.5l5 5 10-11" />
        </svg>
      );
    case 'exit':
      return (
        <svg {...common}>
          <path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4" />
          <path d="M10 8l-4 4 4 4" />
          <path d="M6 12h9" />
        </svg>
      );
    case 'close':
      return (
        <svg {...common}>
          <path d="M6 6l12 12" />
          <path d="M18 6L6 18" />
        </svg>
      );
    default:
      return null;
  }
}

export interface ImportantButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  /** Which important action this is. Defaults to `primary`. */
  variant?: ImportantActionVariant;
  /**
   * Glyph override. `null` renders no icon. Defaults to the variant's icon —
   * confirm/check, back arrow, exit door, close X.
   */
  icon?: ImportantActionIcon | null;
  /** Primary fill colour (the selected character's accent). Ignored by other variants. */
  accent?: string;
  children?: ReactNode;
}

/**
 * The one button for confirm / back / exit / close. See the file header before
 * adding another bespoke important-action <button>.
 */
export const ImportantButton = forwardRef<HTMLButtonElement, ImportantButtonProps>(
  function ImportantButton(
    {
      variant = 'primary',
      icon,
      accent,
      className = '',
      children,
      disabled = false,
      style,
      type = 'button',
      onPointerDown,
      onPointerUp,
      onPointerLeave,
      onPointerCancel,
      onKeyDown,
      onKeyUp,
      onBlur,
      ...rest
    },
    ref,
  ) {
    const [pressed, setPressed] = useState(false);

    // A button that turns disabled mid-press must not stay visually depressed.
    useEffect(() => {
      if (disabled) setPressed(false);
    }, [disabled]);

    const glyph = icon === null ? null : (icon ?? IMPORTANT_DEFAULT_ICON[variant]);
    const iconOnly =
      glyph !== null &&
      (children === undefined ||
        children === null ||
        children === false ||
        children === '');

    const handlePointerDown = (event: PointerEvent<HTMLButtonElement>) => {
      if (!(event.pointerType === 'mouse' && event.button !== 0)) {
        setPressed((prev) => nextImportantPressed(prev, 'down', disabled));
      }
      onPointerDown?.(event);
    };
    const handlePointerUp = (event: PointerEvent<HTMLButtonElement>) => {
      setPressed((prev) => nextImportantPressed(prev, 'up', disabled));
      onPointerUp?.(event);
    };
    const handlePointerLeave = (event: PointerEvent<HTMLButtonElement>) => {
      setPressed((prev) => nextImportantPressed(prev, 'leave', disabled));
      onPointerLeave?.(event);
    };
    const handlePointerCancel = (event: PointerEvent<HTMLButtonElement>) => {
      setPressed((prev) => nextImportantPressed(prev, 'cancel', disabled));
      onPointerCancel?.(event);
    };
    const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
      if (event.key === ' ' || event.key === 'Enter') {
        setPressed((prev) => nextImportantPressed(prev, 'key-down', disabled));
      }
      onKeyDown?.(event);
    };
    const handleKeyUp = (event: KeyboardEvent<HTMLButtonElement>) => {
      if (event.key === ' ' || event.key === 'Enter' || event.key === 'Escape') {
        setPressed((prev) => nextImportantPressed(prev, 'key-up', disabled));
      }
      onKeyUp?.(event);
    };
    const handleBlur = () => {
      setPressed((prev) => nextImportantPressed(prev, 'blur', disabled));
    };

    return (
      <button
        {...rest}
        ref={ref}
        type={type}
        disabled={disabled}
        data-important-action={variant}
        data-pressed={pressed ? 'true' : 'false'}
        data-icon-only={iconOnly ? '' : undefined}
        className={`important-btn important-btn--${variant} ${className}`.trim()}
        style={
          accent
            ? ({ ...style, '--important-accent': accent } as CSSProperties)
            : style
        }
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerLeave}
        onPointerCancel={handlePointerCancel}
        onKeyDown={handleKeyDown}
        onKeyUp={handleKeyUp}
        onBlur={handleBlur}
      >
        {glyph ? <ImportantGlyph name={glyph} /> : null}
        {iconOnly ? (
          <span className="sr-only">{children}</span>
        ) : (
          <span className="important-btn__label">{children}</span>
        )}
      </button>
    );
  },
);

export default ImportantButton;
