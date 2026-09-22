import React from 'react';

interface PageHeaderProps {
  overline: string;
  title: React.ReactNode;
  description: React.ReactNode;
  actions?: React.ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = ({ overline, title, description, actions }) => {
  return (
    <header className="mb-8 font-sans flex items-start justify-between">
      <div>
        <h3 className="text-[10px] font-mono tracking-[0.2em] text-indigo-400 uppercase font-semibold mb-1.5">
          {overline}
        </h3>
        <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-3">
          {title}
        </h1>
        <div className="text-xs text-slate-400 mt-2 max-w-2xl leading-relaxed flex items-center gap-2">
          {description}
        </div>
      </div>
      {actions && (
        <div className="flex items-center gap-4">
          {actions}
        </div>
      )}
    </header>
  );
};
