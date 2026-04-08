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
  const baseStyles =
    'inline-flex items-center justify-center font-semibold transition-all duration-200 active:scale-[0.97] disabled:opacity-50 disabled:pointer-events-none cursor-pointer tracking-tight';

  const variants = {
    primary:
      'text-white hover:opacity-90 hover:translate-y-[-1px] active:translate-y-0',
    outline:
      'bg-transparent text-slate-700 hover:bg-[var(--color-surface-container)] hover:translate-y-[-1px]',
    ghost:
      'bg-transparent text-slate-500 hover:bg-[var(--color-surface-container)] hover:text-[var(--color-on-surface)]',
    danger:
      'bg-red-50 text-red-600 hover:bg-red-100',
  };

  const variantInlineStyles: Record<ButtonVariant, React.CSSProperties> = {
    primary: {
      background: 'var(--color-primary)',
    },
    outline: {
      border: '1.5px solid rgba(194, 198, 214, 0.40)',
    },
    ghost: {},
    danger: {
      border: '1.5px solid rgba(239, 68, 68, 0.20)',
    },
  };

  const sizes = {
    sm: 'px-3 py-1.5 text-xs rounded-md gap-1.5',
    md: 'px-5 py-2.5 text-sm rounded-md gap-2',
    lg: 'px-6 py-3 text-sm rounded-md gap-2.5',
    icon: 'p-2 rounded-md',
  };

  return (
    <button
      className={`${baseStyles} ${variants[variant]} ${sizes[size]} ${className}`}
      style={variantInlineStyles[variant]}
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
