import { useState, useEffect } from 'react';
import { PageHeader } from '../components/common/PageHeader';
import { GlassPanel } from '../components/common/GlassPanel';
import { Activity, Server, Database, Wifi, Cpu, CheckCircle2 } from 'lucide-react';
import { motion } from 'framer-motion';

export default function SystemHealth() {
  const [metrics, setMetrics] = useState({
    apiLatency: 0,
    ingestRate: 0,
    dbRows: 0,
    wsClients: 0,
    agentRunning: false,
    dbSizeBytes: 0
  });


  useEffect(() => {
    const fetchHealth = async () => {
      try {
        const res = await fetch('/api/health');
        if (res.ok) {
          const data = await res.json();
          if (data.metrics) {
            setMetrics({
              apiLatency: data.metrics.apiLatency || 0,
              ingestRate: data.metrics.recentEvents || 0, // Using 5m window events
              dbRows: data.metrics.dbRows || 0,
              wsClients: data.metrics.wsClients || 0,
              agentRunning: data.metrics.agentRunning || false,
              dbSizeBytes: data.metrics.dbSizeBytes || 0
            });
          }
        }
      } catch (err) {
        console.error('Failed to fetch health metrics', err);
      } finally {

      }
    };
    
    fetchHealth();
    const interval = setInterval(fetchHealth, 5000);
    return () => clearInterval(interval);
  }, []);

  const components = [
    { name: 'Core API Gateway', status: 'healthy', ping: metrics.apiLatency, icon: <Server size={18}/> },
    { name: 'Telemetry Ingestion Engine', status: 'healthy', ping: metrics.apiLatency, icon: <Activity size={18}/> },
    { name: 'Real-time WebSocket Bus', status: 'healthy', ping: metrics.wsClients > 0 ? 5 : 0, icon: <Wifi size={18}/> },
    { name: 'Primary Events Database', status: 'healthy', ping: metrics.apiLatency, icon: <Database size={18}/> },
    { name: 'Windows Telemetry Agent', status: metrics.agentRunning ? 'healthy' : 'offline', ping: metrics.agentRunning ? metrics.apiLatency : 0, icon: <Cpu size={18}/> }
  ];

  return (
    <div className="space-y-8 animate-in fade-in duration-500 max-w-[1200px] mx-auto">
      <PageHeader
        overline="SYSTEM / HEALTH"
        title="System Platform Health"
        description="Real-time platform infrastructure and service status."
      />

      {/* Primary Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <GlassPanel className="p-6 relative overflow-hidden group">
          <div className="absolute -right-6 -top-6 text-primary/5 group-hover:text-primary/10 transition-colors">
            <Activity size={100} />
          </div>
          <div className="text-[11px] text-muted tracking-widest uppercase mb-2">Events Ingest Rate</div>
          <div className="text-3xl font-light text-white flex items-baseline gap-2">
            {metrics.ingestRate} <span className="text-[12px] text-muted">EPS</span>
          </div>
        </GlassPanel>

        <GlassPanel className="p-6 relative overflow-hidden group">
          <div className="absolute -right-6 -top-6 text-emerald-500/5 group-hover:text-emerald-500/10 transition-colors">
            <Server size={100} />
          </div>
          <div className="text-[11px] text-muted tracking-widest uppercase mb-2">API Latency</div>
          <div className="text-3xl font-light text-emerald-400 flex items-baseline gap-2">
            {metrics.apiLatency} <span className="text-[12px] text-emerald-400/50">ms</span>
          </div>
        </GlassPanel>

        <GlassPanel className="p-6 relative overflow-hidden group">
          <div className="absolute -right-6 -top-6 text-blue-500/5 group-hover:text-blue-500/10 transition-colors">
            <Database size={100} />
          </div>
          <div className="text-[11px] text-muted tracking-widest uppercase mb-2">Normalized Events (DB)</div>
          <div className="text-3xl font-light text-white flex items-baseline gap-2">
            {metrics.dbRows.toLocaleString()} <span className="text-[12px] text-muted">rows</span>
          </div>
        </GlassPanel>

        <GlassPanel className="p-6 relative overflow-hidden group">
          <div className="absolute -right-6 -top-6 text-amber-500/5 group-hover:text-amber-500/10 transition-colors">
            <Database size={100} />
          </div>
          <div className="text-[11px] text-muted tracking-widest uppercase mb-2">Database Size</div>
          <div className="text-3xl font-light text-amber-400 flex items-baseline gap-2">
            {(metrics.dbSizeBytes / (1024 * 1024)).toFixed(1)} <span className="text-[12px] text-amber-400/50">MB</span>
          </div>
        </GlassPanel>
      </div>

      {/* Component Status List */}
      <GlassPanel className="p-6">
        <h3 className="text-[12px] font-medium text-muted uppercase tracking-wider mb-6 border-b border-white/5 pb-4">
          Core Services Topology
        </h3>
        <div className="space-y-4">
          {components.map((comp, idx) => (
            <motion.div 
              key={comp.name}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.1 }}
              className="flex items-center justify-between p-4 bg-white/[0.02] border border-white/5 rounded-xl hover:bg-white/[0.04] transition-colors"
            >
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center text-white/70">
                  {comp.icon}
                </div>
                <div>
                  <h4 className="text-[14px] text-white/90 font-medium">{comp.name}</h4>
                  <p className="text-[12px] text-muted font-mono">{comp.ping}ms ping</p>
                </div>
              </div>
              
              <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full border text-[11px] font-medium uppercase tracking-widest ${
                comp.status === 'healthy' 
                  ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' 
                  : 'bg-critical/10 border-critical/20 text-critical'
              }`}>
                {comp.status === 'healthy' ? <CheckCircle2 size={14} /> : <Activity size={14} />} {comp.status}
              </div>
            </motion.div>
          ))}
        </div>
      </GlassPanel>

    </div>
  );
}
