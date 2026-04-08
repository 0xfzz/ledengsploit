import React from 'react';

type BadgeVariant = 'slate' | 'primary' | 'success' | 'warning' | 'error';

interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: BadgeVariant;
}

export function Badge({ children, variant = 'slate', className = '', ...props }: BadgeProps) {
  const baseStyles = 'inline-flex items-center justify-center rounded-full px-2 py-0.5 text-xs font-bold leading-none uppercase';
  
  const variants = {
    slate: 'bg-slate-100 text-slate-600',
    primary: 'bg-primary/10 text-primary',
    success: 'bg-green-100 text-green-700',
    warning: 'bg-amber-100 text-amber-700',
    error: 'bg-red-100 text-red-700',
  };

  const currentVariant = variants[variant];

  return (
    <div className={`${baseStyles} ${currentVariant} ${className}`} {...props}>
      {children}
    </div>
  );
}
