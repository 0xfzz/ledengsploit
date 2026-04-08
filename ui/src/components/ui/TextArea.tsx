import React from 'react';

interface TextAreaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: boolean;
}

export function TextArea({ error = false, className = '', ...props }: TextAreaProps) {
  const baseStyles = 'w-full rounded-xl border-2 bg-white px-4 py-2.5 text-xs font-medium text-slate-700 transition-all outline-none resize-none leading-relaxed';
  const defaultStyles = 'border-slate-300 focus:border-primary/50 placeholder:text-slate-300';
  const errorStyles = 'border-red-400 focus:border-red-500 bg-red-50/10 placeholder:text-red-300';

  return (
    <textarea
      className={`${baseStyles} ${error ? errorStyles : defaultStyles} ${className}`}
      {...props}
    />
  );
}
