import React from 'react';

type BadgeSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'SUCCESS' | 'OPERATIONAL' | 'OFFLINE' | 'UNKNOWN';

interface BadgeProps {
  severity: BadgeSeverity | string;
  children?: React.ReactNode;
  className?: string;
  dot?: boolean;
}

export function Badge({ severity, children, className = '', dot = true }: BadgeProps) {
  const normalized = severity?.toString().toUpperCase();
  
  let colorClass = 'bg-white/10 text-white/70';
  let dotColor = 'bg-white/30';
  
  if (normalized === 'CRITICAL' || normalized === 'OFFLINE') {
    colorClass = 'bg-critical/10 text-critical border border-critical/30 shadow-[0_0_12px_rgba(225,29,72,0.3)]';
    dotColor = 'bg-critical shadow-[0_0_8px_rgba(225,29,72,0.8)]';
  } else if (normalized === 'HIGH') {
    colorClass = 'bg-high/10 text-high border border-high/30 shadow-[0_0_8px_rgba(217,119,6,0.2)]';
    dotColor = 'bg-high shadow-[0_0_8px_rgba(217,119,6,0.8)]';
  } else if (normalized === 'MEDIUM') {
    colorClass = 'bg-medium/10 text-medium border border-medium/20';
    dotColor = 'bg-medium';
  } else if (normalized === 'LOW') {
    colorClass = 'bg-low/10 text-low border border-low/20';
    dotColor = 'bg-low';
  } else if (normalized === 'SUCCESS' || normalized === 'OPERATIONAL') {
    colorClass = 'bg-success/10 text-success border border-success/20';
    dotColor = 'bg-success';
  } else if (normalized === 'NEW') {
    colorClass = 'bg-primary/10 text-primary border border-primary/20';
    dotColor = 'bg-primary';
  }

  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-mono tracking-wide ${colorClass} ${className}`}>
      {dot && <div className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />}
      {children || normalized}
    </span>
  );
}
