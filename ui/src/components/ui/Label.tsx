import React from 'react';

interface LabelProps extends React.LabelHTMLAttributes<HTMLLabelElement> {
  children: React.ReactNode;
}

export function Label({ children, className = '', ...props }: LabelProps) {
  const baseStyles = 'text-xs font-black uppercase text-slate-400 mb-1.5 inline-block cursor-default';

  return (
    <label className={`${baseStyles} ${className}`} {...props}>
      {children}
    </label>
  );
}
