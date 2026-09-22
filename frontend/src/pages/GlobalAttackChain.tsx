import { useState, useEffect } from 'react';
import axios from 'axios';
import { GlassPanel } from '../components/common/GlassPanel';
import { Badge } from '../components/common/Badge';
import { ShieldAlert, RefreshCw, Crosshair, Network, Zap, Key, Terminal, Server } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { PageHeader } from '../components/common/PageHeader';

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
          const evRes = await axios.get(`http://localhost:8001/api/cases/${top.id}/timeline`);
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

  // Intelligent Event Deduplication (Grouping)
  const groupedEvents: any[] = [];
  events.forEach((ev) => {
    const last = groupedEvents[groupedEvents.length - 1];
    if (last && last.event_type === ev.event_type) {
      last.count = (last.count || 1) + 1;
      last.endTime = new Date(ev.timestamp).toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
    } else {
      groupedEvents.push({ 
        ...ev, 
        count: 1, 
        startTime: new Date(ev.timestamp).toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }) 
      });
    }
  });

  const nodes = groupedEvents.map((ev, i) => {
    const isCritical = ev.event_type?.includes('powershell') || ev.event_type?.includes('malware') || ev.event_type?.includes('auth_fail');
    const isWarning = ev.event_type?.includes('anomaly') || ev.event_type?.includes('auth_success');
    
    return {
      id: `node-${i}`,
      title: ev.event_type,
      time: ev.count > 1 ? `${ev.startTime} - ${ev.endTime}` : ev.startTime,
      host: ev.hostname,
      user: ev.username,
      cmd: ev.command_line || ev.process,
      type: isCritical ? 'malicious' : (isWarning ? 'suspicious' : 'info'),
      count: ev.count
    };
  });

  return (
    <div className="h-full flex flex-col space-y-6 animate-in fade-in duration-500">
      <PageHeader 
        overline="INVESTIGATION & FORENSICS // ATTACK RECONSTRUCTION"
        title={
          <>
            <Network className="text-primary" size={28} />
            Global Attack Reconstruction
          </>
        }
        description="Real-time kill-chain visualization for active high-priority incidents."
        actions={
          <>
            <div className="text-right mr-4">
              <div className="text-[11px] text-muted uppercase tracking-widest mb-1">Targeting Case</div>
              <div className="text-[14px] font-mono text-white flex items-center gap-2">
                {criticalCase.id} <Badge severity={criticalCase.priority}>{criticalCase.priority}</Badge>
              </div>
            </div>
            <button 
              onClick={() => navigate(`/cases/${criticalCase.id}`)}
              className="bg-primary/20 hover:bg-primary/30 text-primary border border-primary/30 px-4 py-2 rounded-lg text-[12px] font-medium transition-colors"
            >
              Open Investigation
            </button>
          </>
        }
      />

      <GlassPanel className="flex-1 overflow-hidden relative p-8 flex flex-col items-center justify-center bg-[url('/grid-pattern.svg')] bg-center">
        {/* Full Screen Graph Render */}
        <div className="w-full h-full overflow-x-auto custom-scrollbar flex items-center">
          <div className="flex items-center min-w-max px-24 relative h-[300px]">
            {/* Glowing Rail */}
            <div className="absolute top-1/2 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-primary/30 to-transparent -translate-y-1/2 z-0" />
            <div className="absolute top-1/2 left-0 right-0 h-[1px] bg-primary/50 -translate-y-1/2 z-0 shadow-[0_0_15px_rgba(99,102,241,0.5)]" />
            
            {nodes.map((node, i) => {
              const isTop = i % 2 === 0;
              const NodeIcon = node.title.includes('auth') ? Key : node.title.includes('process') ? Terminal : node.title.includes('network') ? Network : Zap;
              
              const colorClass = node.type === 'malicious' 
                ? 'text-red-400 border-red-500/50 bg-red-500/10 shadow-[0_0_25px_rgba(239,68,68,0.25)]' :
                node.type === 'suspicious' 
                ? 'text-amber-400 border-amber-500/50 bg-amber-500/10 shadow-[0_0_25px_rgba(245,158,11,0.25)]' :
                'text-indigo-400 border-indigo-500/50 bg-indigo-500/10 shadow-[0_0_25px_rgba(99,102,241,0.25)]';

              return (
                <div key={node.id} className="relative z-10 flex items-center shrink-0">
                  {i > 0 && <div className="w-32 h-px bg-transparent" />}
                  
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.8 }} 
                    animate={{ opacity: 1, scale: 1 }} 
                    transition={{ delay: i * 0.1 }}
                    className="relative group cursor-crosshair"
                  >
                    {/* The Node Glyph */}
                    <div className={`w-14 h-14 rounded-full border flex items-center justify-center backdrop-blur-md transition-all duration-300 group-hover:scale-125 ${colorClass}`}>
                      <NodeIcon size={22} />
                    </div>
                    
                    {/* Count Badge */}
                    {node.count > 1 && (
                      <div className="absolute -top-2 -right-2 bg-white text-black text-[10px] font-bold px-1.5 py-0.5 rounded-md border border-white/20 shadow-lg">
                        x{node.count}
                      </div>
                    )}

                    {/* Minimalist Labels (Alternating Top/Bottom) */}
                    <div className={`absolute left-1/2 -translate-x-1/2 w-max text-center transition-all duration-300 opacity-80 group-hover:opacity-100 group-hover:-translate-y-1 ${isTop ? 'bottom-full mb-5' : 'top-full mt-5'}`}>
                      <div className="text-[10px] text-muted font-mono mb-1.5">{node.time}</div>
                      <div className={`text-[13px] font-bold uppercase tracking-[0.15em] mb-1.5 ${
                        node.type === 'malicious' ? 'text-red-400' : node.type === 'suspicious' ? 'text-amber-400' : 'text-indigo-400'
                      }`}>
                        {node.title.replace(/_/g, ' ')}
                      </div>
                      <div className="text-[11px] text-white/80 font-medium tracking-wide">{node.host}</div>
                      <div className="text-[10px] text-muted/60">{node.user}</div>
                    </div>

                    {/* Hover Glass Tooltip */}
                    {node.cmd && node.cmd !== '-' && (
                      <div className="absolute left-1/2 -translate-x-1/2 top-1/2 -translate-y-1/2 mt-20 opacity-0 group-hover:opacity-100 group-hover:mt-16 transition-all duration-300 pointer-events-none z-50">
                        <div className="w-max max-w-[320px] p-4 rounded-xl bg-black/90 backdrop-blur-2xl border border-white/10 shadow-2xl">
                          <div className="text-[10px] uppercase text-muted mb-2 tracking-widest flex items-center gap-2">
                            <Terminal size={12} />
                            Command / Process
                          </div>
                          <div className="text-[11px] font-mono text-white/80 whitespace-pre-wrap break-all leading-relaxed">
                            {node.cmd}
                          </div>
                        </div>
                      </div>
                    )}
                  </motion.div>
                </div>
              );
            })}
          </div>
        </div>
      </GlassPanel>
    </div>
  );
}
