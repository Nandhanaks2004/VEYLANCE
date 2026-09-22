import { useState, useEffect } from 'react';
import axios from 'axios';
import { GlassPanel } from '../components/common/GlassPanel';
import { Badge } from '../components/common/Badge';
import { ShieldAlert, RefreshCw, Crosshair, Network, Zap } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';

export default function GlobalAttackChain() {
  const [loading, setLoading] = useState(true);
  const [criticalCase, setCriticalCase] = useState<any>(null);
  const [events, setEvents] = useState<any[]>([]);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchTopCase = async () => {
      try {
        const res = await axios.get('http://localhost:8001/api/cases');
        // Find highest priority active case
        const cases = res.data || [];
        const openCases = cases.filter((c: any) => c.status === 'INVESTIGATING');
        
        let top = openCases.find((c: any) => c.priority === 'CRITICAL');
        if (!top && openCases.length > 0) top = openCases[0];
        if (!top && cases.length > 0) top = cases[0];
        
        if (top) {
          setCriticalCase(top);
          const evRes = await axios.get(`http://localhost:8001/api/cases/${top.id}/events`);
          setEvents(evRes.data || []);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchTopCase();
  }, []);

  if (loading) {
    return <div className="h-full flex items-center justify-center text-muted">Loading attack chain...</div>;
  }

  if (!criticalCase) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-muted space-y-4">
        <ShieldAlert size={48} className="opacity-50" />
        <p>No active incidents to display on global chain.</p>
      </div>
    );
  }

  // Same Node mapping logic as CaseInvestigation
  const nodes = events.map((ev, i) => {
    const isCritical = ev.event_type?.includes('powershell') || ev.event_type?.includes('malware') || ev.event_type?.includes('auth_fail');
    const isWarning = ev.event_type?.includes('anomaly') || ev.event_type?.includes('auth_success');
    
    return {
      id: `node-${i}`,
      title: ev.event_type,
      time: new Date(ev.timestamp).toLocaleTimeString(),
      host: ev.hostname,
      user: ev.username,
      cmd: ev.command_line || ev.process,
      type: isCritical ? 'malicious' : (isWarning ? 'suspicious' : 'info')
    };
  });

  return (
    <div className="h-full flex flex-col space-y-6 animate-in fade-in duration-500">
      <header className="flex justify-between items-end shrink-0">
        <div>
          <h1 className="text-[28px] font-light tracking-tight text-white mb-2 flex items-center gap-3">
            <Network className="text-primary" size={28} />
            Global Attack Reconstruction
          </h1>
          <p className="text-[14px] text-muted font-light">
            Real-time kill-chain visualization for active high-priority incidents.
          </p>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <div className="text-[11px] text-muted uppercase tracking-widest mb-1">Targeting Case</div>
            <div className="text-[14px] font-mono text-white flex items-center gap-2">
              {criticalCase.id} <Badge severity={criticalCase.priority}>{criticalCase.priority}</Badge>
            </div>
          </div>
          <button 
            onClick={() => navigate(`/cases/${criticalCase.id}`)}
            className="bg-white/5 hover:bg-white/10 text-white border border-white/10 px-4 py-2 rounded-lg text-[12px] transition-colors"
          >
            Open Investigation
          </button>
        </div>
      </header>

      <GlassPanel className="flex-1 overflow-hidden relative p-8 flex items-center justify-center bg-[url('/grid-pattern.svg')] bg-center">
        {/* Full Screen Graph Render */}
        <div className="w-full max-w-[1200px] overflow-x-auto custom-scrollbar pb-10">
          <div className="flex items-center min-w-max px-12 relative pt-[100px] pb-[100px]">
            {/* Horizontal Line connecting all */}
            <div className="absolute top-1/2 left-0 right-0 h-0.5 bg-white/10 -translate-y-1/2 z-0" />
            
            {nodes.map((node, i) => (
              <div key={node.id} className="relative z-10 flex items-center">
                
                {/* Connector from previous node */}
                {i > 0 && <div className="w-16 h-0.5 bg-white/20" />}
                
                {/* Node Container */}
                <motion.div 
                  initial={{ opacity: 0, scale: 0.8 }} 
                  animate={{ opacity: 1, scale: 1 }} 
                  transition={{ delay: i * 0.1 }}
                  className="relative group"
                >
                  <div className={`w-[220px] rounded-xl border p-4 backdrop-blur-xl shadow-xl transition-all cursor-crosshair hover:-translate-y-1 ${
                    node.type === 'malicious' ? 'bg-red-500/10 border-red-500/30 hover:border-red-500/60 hover:shadow-[0_0_30px_rgba(239,68,68,0.2)]' :
                    node.type === 'suspicious' ? 'bg-amber-500/10 border-amber-500/30 hover:border-amber-500/60 hover:shadow-[0_0_30px_rgba(245,158,11,0.2)]' :
                    'bg-white/5 border-white/10 hover:border-white/30 hover:shadow-[0_0_30px_rgba(255,255,255,0.1)]'
                  }`}>
                    <div className="flex items-center justify-between mb-3 border-b border-white/5 pb-2">
                      <span className="text-[10px] font-mono text-muted">{node.time}</span>
                      {node.type === 'malicious' && <Zap size={12} className="text-red-400" />}
                    </div>
                    
                    <h4 className={`text-[13px] font-medium mb-3 ${
                      node.type === 'malicious' ? 'text-red-400' :
                      node.type === 'suspicious' ? 'text-amber-400' : 'text-white/90'
                    }`}>
                      {node.title.replace(/_/g, ' ')}
                    </h4>

                    <div className="space-y-1.5 text-[11px]">
                      <div className="flex justify-between">
                        <span className="text-muted/60">Host</span>
                        <span className="text-white/80 font-mono truncate max-w-[120px]">{node.host || '-'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted/60">User</span>
                        <span className="text-white/80 truncate max-w-[120px]">{node.user || '-'}</span>
                      </div>
                    </div>

                    {node.cmd && node.cmd !== '-' && (
                      <div className="mt-3 p-2 rounded bg-black/40 border border-white/5 text-[10px] text-muted font-mono truncate">
                        {node.cmd}
                      </div>
                    )}
                  </div>
                </motion.div>
              </div>
            ))}
          </div>
        </div>
      </GlassPanel>
    </div>
  );
}
