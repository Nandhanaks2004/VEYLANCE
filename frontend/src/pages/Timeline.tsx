import { useState, useEffect, useMemo } from 'react';

import { useSearchParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Loader2, AlertCircle, Search, Filter, ChevronDown, X } from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader';
import { GlassPanel } from '../components/common/GlassPanel';
import apiClient from '../config/api';

const EVENT_TYPES = [
  'LOGIN_SUCCESS',
  'LOGIN_FAILED',
  'LOGOUT',
  'PROCESS_CREATED',
  'PROCESS_TERMINATED',
  'FILE_MODIFIED',
  'FILE_DELETED',
  'NETWORK_CONNECTION',
  'DNS_QUERY',
  'REGISTRY_MODIFIED',
  'ALERT_TRIGGERED',
  'USER_CREATED',
  'USER_DELETED',
  'PRIVILEGE_ESCALATION',
  'MALWARE_DETECTED',
];

const TYPE_COLORS: Record<string, string> = {
  LOGIN_SUCCESS: 'bg-success/10 text-success border-success/20',
  LOGIN_FAILED: 'bg-critical/10 text-critical border-critical/20',
  LOGOUT: 'bg-white/5 text-muted border-white/10',
  PROCESS_CREATED: 'bg-medium/10 text-medium border-medium/20',
  PROCESS_TERMINATED: 'bg-high/10 text-high border-high/20',
  FILE_MODIFIED: 'bg-medium/10 text-medium border-medium/20',
  FILE_DELETED: 'bg-critical/10 text-critical border-critical/20',
  NETWORK_CONNECTION: 'bg-primary/10 text-primary border-primary/20',
  DNS_QUERY: 'bg-primary/10 text-primary border-primary/20',
  REGISTRY_MODIFIED: 'bg-high/10 text-high border-high/20',
  ALERT_TRIGGERED: 'bg-critical/10 text-critical border-critical/20',
  USER_CREATED: 'bg-success/10 text-success border-success/20',
  USER_DELETED: 'bg-critical/10 text-critical border-critical/20',
  PRIVILEGE_ESCALATION: 'bg-critical/10 text-critical border-critical/20',
  MALWARE_DETECTED: 'bg-critical/10 text-critical border-critical/20',
};

function formatTime(ts: string) {
  const d = new Date(ts);
  return d.toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function formatDate(ts: string) {
  const d = new Date(ts);
  return d.toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' });
}

function getDateKey(ts: string) {
  const d = new Date(ts);
  return d.toISOString().slice(0, 10);
}

export default function Timeline() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [typeFilter, setTypeFilter] = useState<string>(searchParams.get('type') || '');
  const [searchQuery, setSearchQuery] = useState(searchParams.get('q') || '');
  const [showTypeDropdown, setShowTypeDropdown] = useState(false);

  useEffect(() => {
    fetchEvents();
  }, []);

  const fetchEvents = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await apiClient.get(`/api/events?limit=500`);
      setEvents(res.data);
    } catch (err: any) {
      console.error('Error fetching events:', err);
      setError(err.response?.data?.detail || 'Failed to fetch events from the API.');
    } finally {
      setLoading(false);
    }
  };

  const filteredEvents = useMemo(() => {
    let result = [...events];

    if (typeFilter) {
      result = result.filter((e) => e.event_type === typeFilter);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (e) =>
          (e.id && e.id.toLowerCase().includes(q)) ||
          (e.username && e.username.toLowerCase().includes(q)) ||
          (e.source_ip && e.source_ip.toLowerCase().includes(q)) ||
          (e.hostname && e.hostname.toLowerCase().includes(q)) ||
          (e.process && e.process.toLowerCase().includes(q)) ||
          (e.command_line && e.command_line.toLowerCase().includes(q))
      );
    }

    result.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

    return result;
  }, [events, typeFilter, searchQuery]);

  const groupedByDate = useMemo(() => {
    const groups: Record<string, any[]> = {};
    filteredEvents.forEach((ev) => {
      const key = getDateKey(ev.timestamp);
      if (!groups[key]) groups[key] = [];
      groups[key].push(ev);
    });
    return groups;
  }, [filteredEvents]);

  const handleTypeFilter = (type: string) => {
    setTypeFilter(type === typeFilter ? '' : type);
    setShowTypeDropdown(false);
  };

  const clearFilters = () => {
    setTypeFilter('');
    setSearchQuery('');
    setSearchParams({});
  };

  const activeFilters = typeFilter || searchQuery;

  return (
    <div className="space-y-6 pb-12 font-sans w-full animate-in fade-in duration-500">
      <PageHeader 
        overline="INVESTIGATION & FORENSICS // TIMELINE"
        title="Forensic Timeline"
        description="Chronological event reconstruction for incident investigation."
      />

      {/* Filter Controls */}
      <GlassPanel className="p-4 flex flex-wrap items-center gap-4">
        {/* Type Filter Dropdown */}
        <div className="relative z-50">
          <button
            onClick={() => setShowTypeDropdown(!showTypeDropdown)}
            className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white/[0.04] border border-white/[0.06] hover:border-white/10 transition-colors text-[12px]"
          >
            <Filter size={14} className="text-muted" />
            <span className={typeFilter ? 'text-primary' : 'text-muted'}>
              {typeFilter || 'Event Type'}
            </span>
            <ChevronDown
              size={12}
              className={`text-muted transition-transform ${showTypeDropdown ? 'rotate-180' : ''}`}
            />
          </button>
          {showTypeDropdown && (
            <div className="absolute top-full left-0 mt-1 glass-panel p-2 min-w-[220px] z-50 max-h-[300px] overflow-y-auto custom-scrollbar">
              <button
                onClick={() => handleTypeFilter('')}
                className={`w-full text-left px-3 py-1.5 rounded-md text-[11px] transition-colors ${
                  !typeFilter ? 'bg-primary/10 text-primary' : 'text-muted hover:bg-white/[0.05] hover:text-white'
                }`}
              >
                All Types
              </button>
              {EVENT_TYPES.map((type) => (
                <button
                  key={type}
                  onClick={() => handleTypeFilter(type)}
                  className={`w-full text-left px-3 py-1.5 rounded-md text-[11px] font-mono transition-colors ${
                    typeFilter === type
                      ? 'bg-primary/10 text-primary'
                      : 'text-muted hover:bg-white/[0.05] hover:text-white'
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Search Input */}
        <div className="flex-1 min-w-[240px] relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by username, IP, host, or process..."
            className="w-full bg-white/[0.04] border border-white/[0.06] rounded-lg pl-9 pr-3 py-2 text-[12px] text-white placeholder:text-muted/50 focus:outline-none focus:border-primary/40 transition-colors"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-white transition-colors"
            >
              <X size={12} />
            </button>
          )}
        </div>

        {/* Clear All */}
        {activeFilters && (
          <button
            onClick={clearFilters}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-[11px] text-muted hover:text-critical hover:bg-critical/10 transition-colors"
          >
            <X size={12} />
            Clear
          </button>
        )}

        {/* Result Count */}
        <div className="text-[11px] text-muted ml-auto">
          {loading ? (
            <span className="text-muted/50">Loading...</span>
          ) : (
            <span>
              {filteredEvents.length}{' '}
              <span className="text-muted/60">event{filteredEvents.length !== 1 ? 's' : ''}</span>
            </span>
          )}
        </div>
      </GlassPanel>

      {/* Timeline Content */}
      <GlassPanel className="p-6 min-h-[500px]">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-24 gap-3">
            <Loader2 className="animate-spin text-primary/30" size={28} />
            <p className="text-[12px] text-muted">Fetching forensic events...</p>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center py-24 gap-3">
            <AlertCircle size={28} className="text-critical/50" />
            <p className="text-[13px] text-muted">{error}</p>
            <button
              onClick={fetchEvents}
              className="mt-2 px-4 py-1.5 rounded-lg bg-primary/10 text-primary text-[12px] hover:bg-primary/20 transition-colors"
            >
              Retry
            </button>
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 gap-3">
            <AlertCircle size={28} className="text-white/10" />
            <p className="text-[13px] text-muted">No events match your filters</p>
            {activeFilters && (
              <button
                onClick={clearFilters}
                className="mt-1 px-4 py-1.5 rounded-lg bg-white/[0.04] text-muted text-[12px] hover:bg-white/[0.06] transition-colors"
              >
                Reset filters
              </button>
            )}
          </div>
        ) : (
          <div className="relative">
            {/* Vertical Timeline Line */}
            <div className="absolute left-[140px] top-0 bottom-0 w-px bg-white/[0.06]" />

            {Object.entries(groupedByDate).map(([dateKey, dayEvents], dayIndex) => (
              <motion.div
                key={dateKey}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: dayIndex * 0.05 }}
                className="mb-8 last:mb-0"
              >
                {/* Date Separator */}
                <div className="flex items-center gap-3 mb-4">
                  <div className="text-[10px] uppercase tracking-widest text-muted/60 font-medium whitespace-nowrap w-[130px] text-right pr-4">
                    {formatDate(dateKey)}
                  </div>
                  <div className="w-2.5 h-2.5 rounded-full bg-primary border-2 border-[var(--color-background)] relative z-10 flex-shrink-0" />
                  <div className="flex-1 h-px bg-white/[0.04]" />
                  <span className="text-[10px] text-muted/40 uppercase tracking-widest">
                    {dayEvents.length} event{dayEvents.length !== 1 ? 's' : ''}
                  </span>
                </div>

                {/* Events for this day */}
                <div className="space-y-1">
                  {dayEvents.map((ev, i) => {
                    const typeColor = TYPE_COLORS[ev.event_type] || 'bg-white/5 text-muted border-white/10';
                    return (
                      <motion.div
                        key={ev.id || `${dateKey}-${i}`}
                        initial={{ opacity: 0, x: -8 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.2, delay: i * 0.015 }}
                        className="flex items-start gap-4 group"
                      >
                        {/* Time Column */}
                        <div className="w-[130px] flex-shrink-0 text-right pr-4 pt-3">
                          <span className="text-[12px] font-mono text-muted group-hover:text-white/80 transition-colors">
                            {formatTime(ev.timestamp)}
                          </span>
                          <span className="text-[10px] font-mono text-white/15 ml-1">
                            .{new Date(ev.timestamp).getMilliseconds().toString().padStart(3, '0')}
                          </span>
                        </div>

                        {/* Timeline Dot */}
                        <div className="flex-shrink-0 relative z-10 mt-3.5">
                          <div className="w-2 h-2 rounded-full bg-white/20 group-hover:bg-primary transition-colors duration-200 ring-2 ring-[var(--color-background)]" />
                        </div>

                        {/* Event Card */}
                        <div className="flex-1 glass-panel p-4 mb-1 group-hover:border-white/10 transition-all">
                          <div className="flex items-center justify-between mb-2.5">
                            <span className={`text-[10px] font-mono tracking-wider uppercase px-2 py-0.5 rounded border ${typeColor}`}>
                              {ev.event_type}
                            </span>
                            <div className="flex items-center gap-4 text-[11px] text-muted/60">
                              {ev.username && (
                                <span className="flex items-center gap-1.5">
                                  <span className="text-[10px] uppercase tracking-widest text-muted/40">User</span>
                                  <Link to={`/users/${ev.username}`} className="text-primary hover:underline font-medium">{ev.username}</Link>
                                </span>
                              )}
                              {ev.hostname && (
                                <span className="flex items-center gap-1.5">
                                  <span className="text-[10px] uppercase tracking-widest text-muted/40">Host</span>
                                  <Link to={`/endpoints/${ev.hostname}`} className="text-primary hover:underline font-mono">{ev.hostname}</Link>
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="grid grid-cols-3 gap-x-6 gap-y-1.5 text-[12px]">
                            {ev.source_ip && (
                              <div className="flex items-baseline gap-2">
                                <span className="text-[10px] uppercase tracking-widest text-muted/40 whitespace-nowrap">Source IP</span>
                                <span className="font-mono text-white/70">{ev.source_ip}</span>
                              </div>
                            )}
                            {ev.hostname && (
                              <div className="flex items-baseline gap-2">
                                <span className="text-[10px] uppercase tracking-widest text-muted/40 whitespace-nowrap">Hostname</span>
                                <Link to={`/endpoints/${ev.hostname}`} className="text-primary hover:underline font-mono">{ev.hostname}</Link>
                              </div>
                            )}
                            {ev.process && (
                              <div className="flex items-baseline gap-2 col-span-2">
                                <span className="text-[10px] uppercase tracking-widest text-muted/40 whitespace-nowrap">Process</span>
                                <span className="font-mono text-white/70 truncate" title={ev.process}>{ev.process}</span>
                              </div>
                            )}
                            {ev.command_line && (
                              <div className="flex items-baseline gap-2 col-span-3">
                                <span className="text-[10px] uppercase tracking-widest text-muted/40 whitespace-nowrap">Command</span>
                                <span className="font-mono text-white/60 truncate text-[11px]" title={ev.command_line}>{ev.command_line}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </GlassPanel>
    </div>
  );
}
