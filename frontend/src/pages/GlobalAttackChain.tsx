import { useState, useEffect } from 'react';

import { GlassPanel } from '../components/common/GlassPanel';
import { Badge } from '../components/common/Badge';
import { ShieldAlert, Network, Zap, Key, Terminal } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { PageHeader } from '../components/common/PageHeader';
import apiClient from '../config/api';

export default function GlobalAttackChain() {
  const [loading, setLoading] = useState(true);
  const [criticalCase, setCriticalCase] = useState<any>(null);
  const [events, setEvents] = useState<any[]>([]);
  const navigate = useNavigate();

  const [mitreMetadata, setMitreMetadata] = useState<Record<string, any>>({});

  useEffect(() => {
    const fetchTopCase = async () => {
      try {
        const res = await apiClient.get(`/api/cases`);
        // Find highest priority active case
        const cases = res.data || [];
        const openCases = cases.filter((c: any) => c.status === 'INVESTIGATING');
        
        let top = openCases.find((c: any) => c.priority === 'CRITICAL');
        if (!top && openCases.length > 0) top = openCases[0];
        if (!top && cases.length > 0) top = cases[0];
        
        if (top) {
          setCriticalCase(top);
          const evRes = await apiClient.get(`/api/cases/${top.id}/timeline`);
          const fetchedEvents = evRes.data || [];
          setEvents(fetchedEvents);

          // Batch fetch MITRE metadata
          const mitreIds = fetchedEvents.map((ev: any) => ev.mitre_technique).filter(Boolean);
          if (mitreIds.length > 0) {
            const { mitreApi } = await import('../services/mitreApi');
            const mitreMap = await mitreApi.getTechniquesBatch(mitreIds);
            setMitreMetadata(mitreMap);
          }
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

  const getMitrePhase = (ev: any) => {
    if (ev.mitre_technique && mitreMetadata[ev.mitre_technique]) {
      const tech = mitreMetadata[ev.mitre_technique];
      if (tech.tactics && tech.tactics.length > 0) {
        return tech.tactics[0].toUpperCase();
      }
    }
    // Fallback if no technique provided
    const et = (ev.event_type || '').toLowerCase();
    if (et.includes('auth_fail')) return 'CREDENTIAL ACCESS';
    if (et.includes('auth_success')) return 'INITIAL ACCESS';
    if (et.includes('powershell') || et.includes('cmd') || et.includes('process')) return 'EXECUTION';
    if (et.includes('malware') || et.includes('ransomware')) return 'IMPACT';
    if (et.includes('network') || et.includes('connection') || et.includes('dns')) return 'COMMAND & CONTROL';
    if (et.includes('privilege') || et.includes('admin')) return 'PRIVILEGE ESCALATION';
    return 'DISCOVERY';
  };

  const getMitreName = (ev: any) => {
    if (ev.mitre_technique && mitreMetadata[ev.mitre_technique]) {
      return mitreMetadata[ev.mitre_technique].name;
    }
    return ev.event_type.replace(/_/g, ' ');
  };

  const nodes = groupedEvents.map((ev, i) => {
    const isCritical = ev.event_type?.includes('powershell') || ev.event_type?.includes('malware') || ev.event_type?.includes('auth_fail');
    const isWarning = ev.event_type?.includes('anomaly') || ev.event_type?.includes('auth_success');
    
    return {
      id: `node-${i}`,
      title: getMitreName(ev),
      time: ev.count > 1 ? `${ev.startTime} - ${ev.endTime}` : ev.startTime,
      host: ev.hostname,
      user: ev.username,
      cmd: ev.command_line || ev.process,
      type: isCritical ? 'malicious' : (isWarning ? 'suspicious' : 'info'),
      count: ev.count,
      phase: getMitrePhase(ev),
      techniqueId: ev.mitre_technique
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
        <div className="w-full h-full overflow-x-auto custom-scrollbar flex items-center">
          <div className="flex items-center min-w-max px-12 relative py-20">
            {/* The Thick Connecting Rail */}
            <div className="absolute top-1/2 left-12 right-12 h-1.5 bg-white/5 -translate-y-1/2 z-0 rounded-full" />
            
            {nodes.map((node, i) => {
              const NodeIcon = node.title.includes('auth') ? Key : node.title.includes('process') ? Terminal : node.title.includes('network') ? Network : Zap;
              
              const colorClass = node.type === 'malicious' 
                ? 'border-red-500/50 bg-red-500/5 hover:border-red-500/80 hover:shadow-[0_15px_40px_rgba(239,68,68,0.2)]' :
                node.type === 'suspicious' 
                ? 'border-amber-500/50 bg-amber-500/5 hover:border-amber-500/80 hover:shadow-[0_15px_40px_rgba(245,158,11,0.2)]' :
                'border-cyan-500/50 bg-cyan-500/5 hover:border-cyan-500/80 hover:shadow-[0_15px_40px_rgba(6,182,212,0.2)]';
                
              const headerColorClass = node.type === 'malicious' 
                ? 'bg-red-500/20 text-red-400' :
                node.type === 'suspicious' 
                ? 'bg-amber-500/20 text-amber-400' :
                'bg-cyan-500/20 text-cyan-400';

              return (
                <div key={node.id} className="relative z-10 flex items-center shrink-0">
                  
                  {/* Connection Segment (Pulse Effect) */}
                  {i > 0 && (
                     <div className={`w-16 h-1.5 relative overflow-hidden ${
                       node.type === 'malicious' ? 'bg-gradient-to-r from-transparent to-red-500/50' : 
                       node.type === 'suspicious' ? 'bg-gradient-to-r from-transparent to-amber-500/50' : 
                       'bg-gradient-to-r from-transparent to-cyan-500/50'
                     }`}>
                       <motion.div 
                         animate={{ x: ['-100%', '100%'] }} 
                         transition={{ repeat: Infinity, duration: 2, ease: 'linear' }}
                         className="absolute inset-0 bg-white/30 w-1/2" 
                       />
                     </div>
                  )}
                  
                  {/* Phase Card */}
                  <motion.div 
                    initial={{ opacity: 0, y: 20 }} 
                    animate={{ opacity: 1, y: 0 }} 
                    transition={{ delay: i * 0.15 }}
                    className={`w-[260px] rounded-xl border backdrop-blur-xl shadow-2xl overflow-hidden flex flex-col transition-all duration-300 hover:-translate-y-2 ${colorClass}`}
                  >
                    {/* Header Area */}
                    <div className={`p-3.5 flex items-center justify-between border-b border-white/5 ${headerColorClass}`}>
                      <span className="text-[10px] font-mono font-bold tracking-[0.2em] truncate pr-2">{node.phase}</span>
                      <NodeIcon size={14} className="shrink-0" />
                    </div>
                    
                    {/* Body Area */}
                    <div className="p-5 flex flex-col gap-4">
                      <div>
                        <div className="text-[10px] text-muted font-mono mb-2">{node.time}</div>
                        <div className="flex items-start gap-2">
                          <div className="flex flex-col">
                            {node.techniqueId && (
                              <span className="text-[10px] text-cyan-400 font-mono mb-0.5">{node.techniqueId}</span>
                            )}
                            <h4 className="text-[15px] font-bold text-white tracking-wide leading-snug">
                              {node.title.replace(/_/g, ' ')}
                            </h4>
                          </div>
                          {node.count > 1 && (
                            <span className="bg-white/10 text-white text-[10px] px-1.5 py-0.5 rounded-md font-bold shrink-0 mt-0.5">
                              x{node.count}
                            </span>
                          )}
                        </div>
                      </div>
                      
                      <div className="space-y-2 mt-2 pt-4 border-t border-white/5">
                        <div className="flex justify-between items-center">
                          <span className="text-[10px] text-muted uppercase tracking-wider">Target Host</span>
                          <span className="text-[12px] text-white/90 font-mono truncate max-w-[130px]">{node.host}</span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-[10px] text-muted uppercase tracking-wider">Account</span>
                          <span className="text-[12px] text-white/90 truncate max-w-[130px]">{node.user}</span>
                        </div>
                      </div>
                      
                      {node.cmd && node.cmd !== '-' && (
                        <div className="mt-2 pt-3">
                           <div className="text-[9px] uppercase tracking-widest text-muted/60 mb-2">Command / Process</div>
                           <div className="p-3 rounded-lg bg-black/40 border border-white/5 text-[11px] text-white/70 font-mono break-all line-clamp-3">
                             {node.cmd}
                           </div>
                        </div>
                      )}
                    </div>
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
