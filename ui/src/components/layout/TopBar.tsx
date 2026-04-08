import React from 'react';

export function TopBar({
  centerContent,
  actionsContent,
  className = '',
}: {
  centerContent?: React.ReactNode;
  actionsContent?: React.ReactNode;
  className?: string;
}) {
  return (
    <header
      className={`z-[100] flex h-16 shrink-0 items-center justify-between bg-[var(--color-surface-container-lowest)] px-8 ${className}`}
      style={{ borderBottom: '1.5px solid rgba(9, 105, 218, 0.10)' }}
    >
      {/* Left Section: Branding + Navigation */}
      <div className="flex items-center gap-6">
        {/* Branding */}
        <div className="flex items-center gap-3">
          <img src="/logo.png" alt="ledengsploit logo" className="h-9 w-9 object-contain" />
          <div className="flex flex-col">
            <span className="text-base font-extrabold lowercase tracking-tight">
              ledengsploit
            </span>
            <span className="text-[10px] font-medium text-slate-400 lowercase">
              orchestrate operations
            </span>
          </div>
        </div>

        {/* Vertical Separator */}
        <div className="h-8 w-[1.5px] bg-slate-200/60" />

        {/* Navigation / Content */}
        <div className="flex items-center">{centerContent}</div>
      </div>

      {/* Actions (Right Section) */}
      <div className="flex items-center gap-4">{actionsContent}</div>
    </header>
  );
}
