import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Monitor, ArrowRight, Server, ShieldAlert, Activity } from 'lucide-react';
import { Badge } from '../components/common/Badge';
import { PageHeader } from '../components/common/PageHeader';

import apiClient from '../config/api';

interface EndpointData {
  hostname: string;
  eventCount: number;
  alertCount: number;
  lastSeen: string | null;
  riskScore: number;
  riskLevel: 'Low' | 'Medium' | 'High';
}

export default function Endpoints() {
  const navigate = useNavigate();
  const [endpoints, setEndpoints] = useState<EndpointData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await apiClient.get('/api/endpoints');
        setEndpoints(res.data);
      } catch (err) {
        console.error('Error fetching endpoints', err);
        setError('Failed to load endpoint data.');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const totalEvents = useMemo(() => endpoints.reduce((s, e) => s + e.eventCount, 0), [endpoints]);
  const totalAlerts = useMemo(() => endpoints.reduce((s, e) => s + e.alertCount, 0), [endpoints]);

  return (
    <div className="space-y-8 pb-12 max-w-[1400px] animate-in fade-in duration-500">
      <PageHeader 
        overline="INTELLIGENCE & ENTITIES // HOST PROFILING"
        title="Endpoints"
        description="Observed host infrastructure and computed risk profiles"
      />

      {/* Summary Cards */}
      {!loading && endpoints.length > 0 && (
        <div className="grid grid-cols-3 gap-5">
          <div className="glass-panel p-6 border-l-2 border-l-cyan-500">
            <div className="text-[10px] text-muted uppercase tracking-widest font-medium mb-2 flex items-center gap-2"><Server size={14}/> Total Endpoints</div>
            <div className="text-[28px] font-light text-white">{endpoints.length}</div>
          </div>
          <div className="glass-panel p-6 border-l-2 border-l-primary">
            <div className="text-[10px] text-muted uppercase tracking-widest font-medium mb-2 flex items-center gap-2"><Activity size={14}/> Total Events</div>
            <div className="text-[28px] font-light text-white">{totalEvents.toLocaleString()}</div>
          </div>
          <div className="glass-panel p-6 border-l-2 border-l-red-500">
            <div className="text-[10px] text-muted uppercase tracking-widest font-medium mb-2 flex items-center gap-2"><ShieldAlert size={14}/> Total Alerts</div>
            <div className="text-[28px] font-light text-white">{totalAlerts.toLocaleString()}</div>
          </div>
        </div>
      )}

      {/* Table */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-panel overflow-hidden p-2"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/5 text-[10px] text-muted uppercase tracking-widest bg-black/20">
                <th className="px-6 py-5 font-medium">Hostname</th>
                <th className="px-6 py-5 font-medium">Risk Profile</th>
                <th className="px-6 py-5 font-medium">Event Volume</th>
                <th className="px-6 py-5 font-medium">Correlated Alerts</th>
                <th className="px-6 py-5 font-medium">Last Observed</th>
                <th className="px-6 py-5 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-16 text-center text-[13px] text-muted">
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-5 h-5 border-2 border-white/10 border-t-primary rounded-full animate-spin" />
                      Loading endpoints...
                    </div>
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={6} className="px-6 py-16 text-center text-[13px] text-critical">
                    <div className="flex flex-col items-center gap-2">
                      <span>{error}</span>
                    </div>
                  </td>
                </tr>
              ) : endpoints.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-16 text-center text-muted">
                    <div className="flex flex-col items-center justify-center gap-3">
                      <Monitor size={32} className="opacity-20" />
                      <span className="text-[14px] font-light">No endpoint data found in telemetry.</span>
                    </div>
                  </td>
                </tr>
              ) : (
                endpoints.map((ep) => (
                  <tr
                    key={ep.hostname}
                    onClick={() => navigate(`/endpoints/${ep.hostname}`)}
                    className="hover:bg-white/[0.04] transition-colors group cursor-pointer"
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-cyan-400">
                          <Monitor size={14} />
                        </div>
                        <span className="text-[13px] text-white/90 font-medium group-hover:text-primary transition-colors">
                          {ep.hostname}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                         <Badge severity={ep.riskLevel.toLowerCase()}>{ep.riskLevel} ({ep.riskScore})</Badge>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-[13px] text-white/80 font-mono">{ep.eventCount.toLocaleString()}</td>
                    <td className="px-6 py-4">
                      <span className={`text-[13px] font-mono ${ep.alertCount > 0 ? 'text-critical' : 'text-muted'}`}>
                        {ep.alertCount.toLocaleString()}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-[11px] text-muted font-mono whitespace-nowrap">
                      {ep.lastSeen ? new Date(ep.lastSeen).toLocaleString() : 'Unknown'}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <ArrowRight size={14} className="text-muted group-hover:text-primary transition-all opacity-0 group-hover:opacity-100 ml-auto" />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </motion.div>
    </div>
  );
}
