import React from 'react';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  hoverable?: boolean;
}

export function Card({ children, hoverable = false, className = '', style, ...props }: CardProps) {
  const baseStyles =
    'rounded-2xl bg-[var(--color-surface-container-lowest)] transition-all duration-200';
  const hoverStyles = hoverable
    ? 'cursor-pointer hover:translate-y-[-2px]'
    : '';

  return (
    <div
      className={`${baseStyles} ${hoverStyles} ${className}`}
      style={{
        border: '1.5px solid rgba(9, 105, 218, 0.12)',
        ...style,
      }}
      {...props}
    >
      {children}
    </div>
  );
}
