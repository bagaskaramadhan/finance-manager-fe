import type { HTMLAttributes, ReactNode } from 'react';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  interactive?: boolean;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const PADDING_CLASSES = {
  none: '',
  sm: 'p-4',
  md: 'p-5',
  lg: 'p-6',
};

export function Card({
  children,
  interactive = false,
  padding = 'md',
  className = '',
  ...rest
}: CardProps) {
  return (
    <div
      className={`rounded-2xl border border-outline-variant bg-surface-container-lowest ${PADDING_CLASSES[padding]} ${
        interactive
          ? 'transition-state cursor-pointer hover:border-primary/30 hover:bg-surface-bright'
          : ''
      } ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}
