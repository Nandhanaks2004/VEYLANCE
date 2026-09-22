import React from 'react';
import { AreaChart, Area, ResponsiveContainer } from 'recharts';
import { GlassPanel } from './GlassPanel';

interface MetricCardProps {
  title: string;
  value: string | number;
  trend: string;
  trendUp: boolean;
  onClick?: () => void;
  sparklineData?: any[];
  loading?: boolean;
}

export function MetricCard({ title, value, trend, trendUp, onClick, sparklineData, loading = false }: MetricCardProps) {
  const strokeColor = trendUp ? '#10B981' : '#E11D48'; // Success or Critical
  const defaultData = [{v:1},{v:2},{v:1.5},{v:3},{v:2.5},{v:4}];
  
  return (
    <div onClick={onClick} className={onClick ? "cursor-pointer" : ""}>
      <GlassPanel glow={true} className="p-6 flex flex-col justify-between h-32 group">
        <div className="text-[11px] font-medium text-muted uppercase tracking-wider group-hover:text-white/80 transition-colors z-10">{title}</div>
        
        <div className="z-10">
          {loading ? (
            <div className="h-9 w-16 bg-white/5 animate-pulse rounded mt-1 mb-2"></div>
          ) : (
            <div className="text-[32px] font-light text-white tracking-tight mb-1">{value}</div>
          )}
          <div className={`text-[11px] font-medium ${trendUp ? 'text-success' : 'text-primary'} flex items-center gap-1 opacity-90`}>
            {trendUp ? '↗' : '↘'} {trend}
          </div>
        </div>
        
        {/* Subtle sparkline background with heartbeat style */}
        <div className="absolute bottom-0 left-0 right-0 h-16 opacity-30 pointer-events-none group-hover:opacity-60 transition-opacity duration-300 z-0">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={sparklineData || defaultData}>
              <defs>
                <linearGradient id={`sparkline-${title.replace(/\s+/g, '')}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={strokeColor} stopOpacity={0.4}/>
                  <stop offset="95%" stopColor={strokeColor} stopOpacity={0}/>
                </linearGradient>
              </defs>
              <Area 
                type="monotone" 
                dataKey="v" 
                stroke={strokeColor} 
                strokeWidth={1.5} 
                fill={`url(#sparkline-${title.replace(/\s+/g, '')})`} 
                isAnimationActive={true}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </GlassPanel>
    </div>
  );
}
