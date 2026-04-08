import React from 'react';

type TopBarProps = {
  centerContent?: React.ReactNode;
  actionsContent?: React.ReactNode;
  className?: string;
};

export function TopBar({ centerContent, actionsContent, className = '' }: TopBarProps) {
  return (
    <header className={`z-[100] flex h-16 shrink-0 items-center justify-between border-b-2 border-slate-300 bg-white px-8 ${className}`}>
      {/* Branding Section */}
      <div className="flex items-center gap-3">
        <img src="/logo.png" alt="ledengsploit logo" className="h-9 w-9 object-contain" />
        <div className="flex flex-col">
          <span className="text-base font-extrabold text-primary lowercase">ledengsploit</span>
          <span className="text-xs font-bold text-slate-400 lowercase">orchestrate operations</span>
        </div>
      </div>

      {/* Center/Navigation Section */}
      <div className="flex flex-1 items-center justify-center px-12">
        {centerContent}
      </div>

      {/* Actions Section */}
      <div className="flex items-center gap-6">
        {actionsContent}
      </div>
    </header>
  );
}
