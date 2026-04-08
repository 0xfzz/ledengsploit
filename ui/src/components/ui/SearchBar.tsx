import React from 'react';
import { Search } from 'lucide-react';
import { Input } from './Input';

interface SearchBarProps extends React.InputHTMLAttributes<HTMLInputElement> {
  containerClassName?: string;
}

export function SearchBar({ containerClassName = '', ...props }: SearchBarProps) {
  return (
    <div className={`relative w-full ${containerClassName}`}>
      <Search 
        size={16} 
        className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-primary transition-colors" 
      />
      <Input
        {...props}
        className={`pl-11 rounded-full ${props.className || ''}`}
      />
    </div>
  );
}
