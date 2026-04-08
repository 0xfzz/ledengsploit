import React from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: boolean;
}

export function Input({ error = false, className = '', style, ...props }: InputProps) {
  const baseStyles =
    'w-full bg-[var(--color-surface-container-lowest)] px-4 py-2.5 text-xs font-medium text-[var(--color-on-surface)] outline-none transition-all duration-150 rounded-md placeholder:text-slate-400';

  const defaultStyles = error
    ? ''
    : '';

  return (
    <input
      className={`${baseStyles} ${defaultStyles} ${className}`}
      style={{
        border: error
          ? '1.5px solid rgba(207, 54, 54, 0.4)'
          : '1.5px solid rgba(194, 198, 214, 0.4)',
        ...style,
      }}
      onFocus={(e) => {
        e.currentTarget.style.borderColor = error ? '#cf3636' : '#0969da';
        e.currentTarget.style.borderWidth = '2px';
        props.onFocus?.(e);
      }}
      onBlur={(e) => {
        e.currentTarget.style.borderColor = error
          ? 'rgba(207, 54, 54, 0.4)'
          : 'rgba(194, 198, 214, 0.4)';
        e.currentTarget.style.borderWidth = '1.5px';
        props.onBlur?.(e);
      }}
      {...props}
    />
  );
}
