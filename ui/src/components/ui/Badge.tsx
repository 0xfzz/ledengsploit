import React from 'react';

type BadgeVariant = 'slate' | 'primary' | 'success' | 'warning' | 'error';

interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: BadgeVariant;
}

export function Badge({ children, variant = 'slate', className = '', ...props }: BadgeProps) {
  const baseStyles =
    'inline-flex items-center justify-center rounded-md px-2 py-0.5 text-[10px] font-semibold leading-none uppercase';

  const variants = {
    slate: 'bg-[var(--color-surface-container)] text-slate-500',
    primary: 'bg-[rgba(9,105,218,0.08)] text-[var(--color-primary)]',
    success: 'bg-[rgba(26,127,55,0.08)] text-[var(--color-success)]',
    warning: 'bg-[rgba(180,83,9,0.08)] text-[var(--color-warning)]',
    error: 'bg-[rgba(207,54,54,0.08)] text-[var(--color-error)]',
  };

  return (
    <div className={`${baseStyles} ${variants[variant]} ${className}`} {...props}>
      {children}
    </div>
  );
}
