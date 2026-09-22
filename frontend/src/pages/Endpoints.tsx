import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Monitor, ArrowRight, Loader2, AlertCircle, Server } from 'lucide-react';
import axios from 'axios';

interface EndpointData {
  hostname: string;
  event_count: number;
  alert_count: number;
  last_seen: string;
}

export default function Endpoints() {
  const navigate = useNavigate();
  const [endpoints, setEndpoints] = useState<EndpointData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchEndpoints = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await axios.get('http://localhost:8001/api/events?limit=500');
      const events = res.data;

      const hostMap = new Map<string, EndpointData>();

      events.forEach((event: any) => {
        const hostname = event.hostname || 'unknown';
        if (!hostMap.has(hostname)) {
          hostMap.set(hostname, {
            hostname,
            event_count: 0,
            alert_count: 0,
            last_seen: event.timestamp,
          });
        }
        const ep = hostMap.get(hostname)!;
        ep.event_count += 1;
        if (event.is_alert || event.severity) {
          ep.alert_count += 1;
        }
        if (new Date(event.timestamp) > new Date(ep.last_seen)) {
          ep.last_seen = event.timestamp;
        }
      });

      const sorted = Array.from(hostMap.values()).sort(
        (a, b) => new Date(b.last_seen).getTime() - new Date(a.last_seen).getTime()
      );

      setEndpoints(sorted);
    } catch (err) {
      console.error('Error fetching endpoints:', err);
      setError('Failed to load endpoint data. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEndpoints();
  }, []);

  return (
    <div className="space-y-8 pb-12 animate-in fade-in duration-500">
      <header className="mb-10">
        <h1 className="text-[28px] font-light tracking-tight text-white mb-2">Endpoints</h1>
        <p className="text-[13px] text-muted font-light">
          Discovered hosts and their associated security activity
        </p>
      </header>

      {loading ? (
        <div className="glass-panel flex flex-col items-center justify-center py-24 gap-3">
          <Loader2 className="animate-spin text-white/20" size={24} />
          <span className="text-[13px] text-muted">Loading endpoints...</span>
        </div>
      ) : error ? (
        <div className="glass-panel flex flex-col items-center justify-center py-24 gap-3">
          <AlertCircle size={28} className="text-critical/60" />
          <span className="text-[13px] text-muted">{error}</span>
          <button
            onClick={fetchEndpoints}
            className="text-[12px] text-primary hover:text-primary/80 transition-colors mt-1"
          >
            Retry
          </button>
        </div>
      ) : endpoints.length === 0 ? (
        <div className="glass-panel flex flex-col items-center justify-center py-24 gap-3">
          <Server size={32} className="text-white/10" />
          <span className="text-[13px] text-muted">No endpoints discovered yet.</span>
          <span className="text-[11px] text-muted/60">Events must be ingested before endpoints appear.</span>
        </div>
      ) : (
        <>
          <div className="flex items-center gap-4 text-[11px] text-muted uppercase tracking-widest font-medium">
            <div className="flex items-center gap-2">
              <Monitor size={14} className="text-primary" />
              <span>{endpoints.length} endpoint{endpoints.length !== 1 ? 's' : ''} discovered</span>
            </div>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass-panel overflow-hidden p-2"
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/5 text-[10px] text-muted uppercase tracking-widest">
                    <th className="px-6 py-5 font-medium">Hostname</th>
                    <th className="px-6 py-5 font-medium text-right">Events</th>
                    <th className="px-6 py-5 font-medium text-right">Alerts</th>
                    <th className="px-6 py-5 font-medium">Last Seen</th>
                    <th className="px-6 py-5 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {endpoints.map((ep) => (
                    <tr
                      key={ep.hostname}
                      onClick={() => navigate(`/endpoints/${encodeURIComponent(ep.hostname)}`)}
                      className="hover:bg-white/[0.02] transition-colors group cursor-pointer"
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center">
                            <Monitor size={14} className="text-primary" />
                          </div>
                          <span className="text-[13px] text-white/90 font-medium group-hover:text-primary transition-colors font-mono">
                            {ep.hostname}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <span className="text-[13px] text-white/80 font-mono">{ep.event_count.toLocaleString()}</span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        {ep.alert_count > 0 ? (
                          <span className="text-[12px] text-critical font-medium">{ep.alert_count}</span>
                        ) : (
                          <span className="text-[12px] text-muted">0</span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-[11px] text-muted font-mono whitespace-nowrap">
                        {new Date(ep.last_seen).toLocaleString()}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <ArrowRight
                          size={14}
                          className="text-muted group-hover:text-primary transition-all opacity-0 group-hover:opacity-100 ml-auto"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </motion.div>
        </>
      )}
    </div>
  );
}
