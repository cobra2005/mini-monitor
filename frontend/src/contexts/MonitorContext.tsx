import { createContext, useContext, type ReactNode } from 'react';
import { useMonitors } from '../hooks/useMonitors.js';
import type { Monitor, MonitorEvent } from '../types/monitor.js';
import type { SocketStatus } from '../hooks/useMonitors.js';

interface MonitorContextValue {
  monitors: Monitor[];
  events: MonitorEvent[];
  clearEvents: () => void;
  socketStatus: SocketStatus;
  loading: boolean;
}

const MonitorContext = createContext<MonitorContextValue | null>(null);

export function MonitorsProvider({ children }: { children: ReactNode }) {
  const value = useMonitors();
  return (
    <MonitorContext.Provider value={value}>{children}</MonitorContext.Provider>
  );
}

export function useMonitorContext() {
  const ctx = useContext(MonitorContext);
  if (!ctx) throw new Error('useMonitorContext must be used within MonitorsProvider');
  return ctx;
}
