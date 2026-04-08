import React from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: boolean;
}

export function Input({ error = false, className = '', ...props }: InputProps) {
  const baseStyles = 'w-full rounded-xl border-2 bg-white px-4 py-2.5 text-xs font-medium text-slate-700 transition-all outline-none';
  const defaultStyles = 'border-slate-300 focus:border-primary/50 placeholder:text-slate-300';
  const errorStyles = 'border-red-400 focus:border-red-500 bg-red-50/10 placeholder:text-red-300';

  return (
    <input
      className={`${baseStyles} ${error ? errorStyles : defaultStyles} ${className}`}
      {...props}
    />
  );
}
