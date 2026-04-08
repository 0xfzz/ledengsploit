import React from 'react';

interface TextAreaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: boolean;
}

export function TextArea({ error = false, className = '', style, ...props }: TextAreaProps) {
  const baseStyles =
    'w-full bg-[var(--color-surface-container-lowest)] px-4 py-3 text-xs font-medium text-[var(--color-on-surface)] outline-none transition-all duration-150 rounded-md resize-none placeholder:text-slate-400';

  return (
    <textarea
      className={`${baseStyles} ${className}`}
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
