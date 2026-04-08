import React from 'react';

interface LabelProps extends React.LabelHTMLAttributes<HTMLLabelElement> {}

export function Label({ children, className = '', ...props }: LabelProps) {
  const baseStyles =
    'text-[10px] font-semibold uppercase text-slate-400 mb-1.5 inline-block cursor-default';

  return (
    <label className={`${baseStyles} ${className}`} {...props}>
      {children}
    </label>
  );
}
