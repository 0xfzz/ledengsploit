import React from 'react';

type ButtonVariant = 'primary' | 'outline' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  isLoading = false,
  leftIcon,
  rightIcon,
  className = '',
  disabled,
  ...props
}: ButtonProps) {
  const baseStyles = 'inline-flex items-center justify-center font-bold transition-all active:scale-95 disabled:opacity-70 disabled:pointer-events-none cursor-pointer';
  
  const variants = {
    primary: 'bg-primary text-white border-2 border-primary/60 hover:bg-primary-hover hover:translate-y-[-1px] active:translate-y-0',
    outline: 'bg-white text-slate-700 border-2 border-slate-300 hover:border-primary/40 hover:bg-slate-50',
    ghost: 'bg-transparent text-slate-500 border-0 hover:bg-slate-100 hover:text-slate-900',
    danger: 'bg-red-50 text-red-600 border-2 border-red-100 hover:bg-red-100 hover:border-red-200',
  };

  const sizes = {
    sm: 'px-3 py-1.5 text-xs rounded-lg gap-1.5',
    md: 'px-5 py-2.5 text-sm rounded-lg gap-2',
    lg: 'px-6 py-3 text-base rounded-xl gap-2.5',
    icon: 'p-2 rounded-lg',
  };

  const currentVariant = variants[variant];
  const currentSize = sizes[size];

  return (
    <button
      className={`${baseStyles} ${currentVariant} ${currentSize} ${className}`}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? (
        <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
      ) : (
        <>
          {leftIcon && <span className="shrink-0">{leftIcon}</span>}
          {children}
          {rightIcon && <span className="shrink-0">{rightIcon}</span>}
        </>
      )}
    </button>
  );
}
