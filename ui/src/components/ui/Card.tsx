import React from 'react';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  hoverable?: boolean;
}

export function Card({ children, hoverable = false, className = '', ...props }: CardProps) {
  const baseStyles = 'rounded-2xl border-2 border-slate-300 bg-white transition-all';
  const hoverStyles = hoverable ? 'hover:border-primary/50 hover:bg-slate-50/30 cursor-pointer' : '';

  return (
    <div className={`${baseStyles} ${hoverStyles} ${className}`} {...props}>
      {children}
    </div>
  );
}
