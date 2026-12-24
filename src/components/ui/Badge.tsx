import type { ReactNode } from 'react';

type BadgeVariant = 'success' | 'warning' | 'error' | 'sage' | 'neutral' | 'mint';

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  success: 'bg-success-container text-on-success-container',
  warning: 'bg-warning-container text-on-warning-container',
  error: 'bg-error-container text-on-error-container',
  sage: 'bg-sage-tint text-on-sage-tint',
  neutral: 'bg-surface-container text-on-surface-variant',
  mint: 'bg-secondary-container text-on-secondary-container',
};

const DOT_CLASSES: Record<BadgeVariant, string> = {
  success: 'bg-success',
  warning: 'bg-warning',
  error: 'bg-error',
  sage: 'bg-primary',
  neutral: 'bg-outline',
  mint: 'bg-secondary',
};

export function Badge({
  children,
  variant = 'neutral',
  dot = false,
  className = '',
}: {
  children: ReactNode;
  variant?: BadgeVariant;
  dot?: boolean;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold leading-4 tracking-[0.2px] ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${DOT_CLASSES[variant]}`} />}
      {children}
    </span>
  );
}
