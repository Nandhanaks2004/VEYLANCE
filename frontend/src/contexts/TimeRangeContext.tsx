import React, { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';

export type TimePreset = '15m' | '1h' | '24h' | '7d' | '30d' | 'custom' | 'all';

interface TimeRangeContextType {
  timePreset: TimePreset;
  startTime: string;
  endTime: string;
  setTimePreset: (preset: TimePreset) => void;
  setCustomRange: (start: string, end: string) => void;
}

const TimeRangeContext = createContext<TimeRangeContextType | undefined>(undefined);

export const TimeRangeProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [timePreset, setTimePreset] = useState<TimePreset>('all');
  const [startTime, setStartTime] = useState<string>('');
  const [endTime, setEndTime] = useState<string>('');

  const setCustomRange = (start: string, end: string) => {
    setStartTime(start);
    setEndTime(end);
    setTimePreset('custom');
  };

  return (
    <TimeRangeContext.Provider value={{ timePreset, startTime, endTime, setTimePreset, setCustomRange }}>
      {children}
    </TimeRangeContext.Provider>
  );
};

export const useTimeRange = () => {
  const context = useContext(TimeRangeContext);
  if (context === undefined) {
    throw new Error('useTimeRange must be used within a TimeRangeProvider');
  }
  return context;
};
