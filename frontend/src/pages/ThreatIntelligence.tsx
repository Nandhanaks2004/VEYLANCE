import { useState, useEffect, useMemo } from "react";
import axios from "axios";
import { motion } from "framer-motion";
import {
  Shield,
  Search,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Loader2,
  Globe,
  Hash,
  Link,
  Server,
  FileText,
  Activity,
  AlertOctagon,
  Network
} from "lucide-react";
import { PageHeader } from "../components/common/PageHeader";
import { GlassPanel } from "../components/common/GlassPanel";
import { Badge } from "../components/common/Badge";

interface IOC {
  id: string;
  ioc_type: string;
  ioc_value: string;
  first_seen: string;
  last_seen: string;
  related_events: string[];
  related_alerts: string[];
  
  // Synthesized KB properties
  reputation: "malicious" | "suspicious" | "benign" | "unknown";
  severityScore: number;
  tags: string[];
}

const IOC_TYPE_ICONS: Record<string, React.ReactNode> = {
  ip: <Server className="w-4 h-4" />,
  domain: <Globe className="w-4 h-4" />,
  url: <Link className="w-4 h-4" />,
  hash: <Hash className="w-4 h-4" />,
  file: <FileText className="w-4 h-4" />,
};

const REPUTATION_STYLES: Record<string, string> = {
  malicious: "text-red-400 border-red-500/20 bg-red-500/10",
  suspicious: "text-amber-400 border-amber-500/20 bg-amber-500/10",
  benign: "text-emerald-400 border-emerald-500/20 bg-emerald-500/10",
  unknown: "text-indigo-400 border-indigo-500/20 bg-indigo-500/10",
};

export default function ThreatIntelligence() {
  const [iocs, setIocs] = useState<IOC[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedIocId, setSelectedIocId] = useState<string | null>(null);

  const fetchIOCs = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await axios.get("http://localhost:8001/api/iocs");
      const rawData = Array.isArray(res.data) ? res.data : res.data.iocs || [];
      
      // Enhance data with synthetic KB properties
      const enhanced: IOC[] = rawData.map((d: any) => {
        const events = d.related_events || [];
        const alerts = d.related_alerts || [];
        
        let rep: "malicious" | "suspicious" | "benign" | "unknown" = "unknown";
        let score = 0;
        let tags: string[] = [d.ioc_type.toUpperCase()];

        if (alerts.length > 0) {
          rep = "malicious";
          score = 90 + Math.min(alerts.length * 2, 10);
          tags.push("High Confidence", "Active Threat");
        } else if (events.length > 5) {
          rep = "suspicious";
          score = 60 + Math.min(events.length, 29);
          tags.push("Anomalous Volume", "Investigating");
        } else if (events.length > 0) {
          rep = "benign";
          score = 20;
          tags.push("Known Entity");
        } else {
          score = 0;
          tags.push("No Recent Activity");
        }

        if (d.ioc_type === 'ip') tags.push("Infrastructure");
        if (d.ioc_type === 'hash') tags.push("Payload");

        return {
          id: d.id,
          ioc_type: d.ioc_type,
          ioc_value: d.ioc_value,
          first_seen: d.first_seen,
          last_seen: d.last_seen,
          related_events: events,
          related_alerts: alerts,
          reputation: rep,
          severityScore: score,
          tags
        };
      });
      
      setIocs(enhanced);
      if (enhanced.length > 0 && !selectedIocId) {
        setSelectedIocId(enhanced[0].id);
      }
    } catch (err: any) {
      setError(err.response?.data?.detail || "Failed to load threat intelligence");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchIOCs();
  }, []);

  const filteredIOCs = useMemo(() => {
    if (!searchQuery) return iocs;
    return iocs.filter(ioc => 
      ioc.ioc_value.toLowerCase().includes(searchQuery.toLowerCase()) || 
      ioc.id.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [iocs, searchQuery]);

  const selectedIoc = useMemo(() => iocs.find(i => i.id === selectedIocId), [iocs, selectedIocId]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
        <p className="text-sm text-muted font-mono tracking-widest uppercase">Initializing Knowledge Base...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
        <AlertTriangle className="w-12 h-12 text-red-500" />
        <p className="text-red-400">{error}</p>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col space-y-6 animate-in fade-in duration-500">
      <PageHeader 
        overline="INTELLIGENCE & ENTITIES // KNOWLEDGE BASE"
        title={
          <>
            <Shield className="text-primary" size={28} />
            Threat Intelligence
          </>
        }
        description="Comprehensive intelligence repository of all recognized indicators and their correlation across active platform cases."
      />

      <div className="flex-1 flex gap-6 overflow-hidden h-[calc(100vh-200px)]">
        
        {/* Left Pane: Index / Search */}
        <div className="w-[400px] flex flex-col gap-4 h-full shrink-0">
          <GlassPanel className="p-4 shrink-0">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
              <input
                type="text"
                placeholder="Search IOCs, Hashes, or IPs..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-black/40 border border-white/10 rounded-lg pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-primary/50 transition-colors"
              />
            </div>
          </GlassPanel>

          <GlassPanel className="flex-1 overflow-y-auto custom-scrollbar p-2">
            <div className="flex flex-col gap-1">
              {filteredIOCs.map(ioc => (
                <button
                  key={ioc.id}
                  onClick={() => setSelectedIocId(ioc.id)}
                  className={`flex flex-col gap-2 p-4 rounded-xl text-left transition-all ${
                    selectedIocId === ioc.id 
                      ? 'bg-primary/20 border border-primary/50 shadow-[0_0_15px_rgba(99,102,241,0.2)]' 
                      : 'bg-transparent border border-transparent hover:bg-white/5'
                  }`}
                >
                  <div className="flex justify-between items-start w-full">
                    <div className="flex items-center gap-2">
                      <div className={`p-1.5 rounded-md ${REPUTATION_STYLES[ioc.reputation]}`}>
                        {IOC_TYPE_ICONS[ioc.ioc_type] || <Hash className="w-4 h-4" />}
                      </div>
                      <span className="font-mono text-[13px] text-white font-medium truncate max-w-[200px]">
                        {ioc.ioc_value}
                      </span>
                    </div>
                    {ioc.reputation === 'malicious' && <AlertOctagon className="w-4 h-4 text-red-400" />}
                  </div>
                  <div className="flex items-center gap-3 text-[10px] text-muted font-mono uppercase tracking-wider">
                    <span>Score: {ioc.severityScore}</span>
                    <span>•</span>
                    <span>{ioc.related_events.length} Events</span>
                  </div>
                </button>
              ))}
            </div>
          </GlassPanel>
        </div>

        {/* Right Pane: Threat Profile */}
        <GlassPanel className="flex-1 overflow-y-auto custom-scrollbar relative p-8">
          {selectedIoc ? (
            <div className="max-w-4xl mx-auto animate-in slide-in-from-right-8 duration-500">
              
              {/* Profile Header */}
              <div className="flex items-start justify-between border-b border-white/10 pb-8 mb-8">
                <div>
                  <div className="flex items-center gap-3 mb-3">
                    <Badge severity={selectedIoc.reputation === 'malicious' ? 'critical' : selectedIoc.reputation === 'suspicious' ? 'high' : 'low'}>
                      {selectedIoc.reputation.toUpperCase()}
                    </Badge>
                    <span className="text-[11px] text-muted font-mono uppercase tracking-[0.2em]">
                      {selectedIoc.ioc_type} Artifact
                    </span>
                  </div>
                  <h2 className="text-3xl font-mono text-white tracking-tight break-all">
                    {selectedIoc.ioc_value}
                  </h2>
                </div>
                
                <div className={`flex flex-col items-end justify-center w-24 h-24 rounded-2xl border ${REPUTATION_STYLES[selectedIoc.reputation]} p-4`}>
                  <div className="text-[10px] uppercase tracking-widest opacity-80 mb-1">Score</div>
                  <div className="text-3xl font-bold">{selectedIoc.severityScore}</div>
                </div>
              </div>

              {/* Tags & Taxonomy */}
              <div className="mb-10">
                <h3 className="text-[11px] uppercase tracking-[0.2em] text-muted mb-4 flex items-center gap-2">
                  <Network size={14} /> Threat Taxonomy
                </h3>
                <div className="flex flex-wrap gap-2">
                  {selectedIoc.tags.map(tag => (
                    <span key={tag} className="px-3 py-1 bg-white/5 border border-white/10 rounded text-[11px] text-white/80 uppercase tracking-wider">
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              {/* Grid Data */}
              <div className="grid grid-cols-2 gap-6 mb-10">
                <div className="bg-black/30 border border-white/5 rounded-xl p-5">
                  <div className="text-[10px] uppercase tracking-[0.2em] text-muted mb-2">First Seen</div>
                  <div className="font-mono text-[13px] text-white">
                    {new Date(selectedIoc.first_seen).toLocaleString()}
                  </div>
                </div>
                <div className="bg-black/30 border border-white/5 rounded-xl p-5">
                  <div className="text-[10px] uppercase tracking-[0.2em] text-muted mb-2">Last Active</div>
                  <div className="font-mono text-[13px] text-white">
                    {new Date(selectedIoc.last_seen).toLocaleString()}
                  </div>
                </div>
              </div>

              {/* Correlation Graph Area */}
              <div>
                <h3 className="text-[11px] uppercase tracking-[0.2em] text-muted mb-4 flex items-center gap-2">
                  <Activity size={14} /> Platform Correlations
                </h3>
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-6 border border-white/10 rounded-xl bg-gradient-to-br from-indigo-500/10 to-transparent">
                    <div className="text-4xl font-light text-white mb-2">{selectedIoc.related_events.length}</div>
                    <div className="text-[11px] text-indigo-300 uppercase tracking-wider">Associated Events</div>
                    <p className="text-[12px] text-muted mt-4">
                      This indicator was detected across {selectedIoc.related_events.length} distinct telemetry events within the environment.
                    </p>
                  </div>
                  
                  <div className="p-6 border border-white/10 rounded-xl bg-gradient-to-br from-red-500/10 to-transparent">
                    <div className="text-4xl font-light text-white mb-2">{selectedIoc.related_alerts.length}</div>
                    <div className="text-[11px] text-red-300 uppercase tracking-wider">Active Alerts</div>
                    <p className="text-[12px] text-muted mt-4">
                      This indicator directly triggered {selectedIoc.related_alerts.length} high-fidelity security alerts within active cases.
                    </p>
                  </div>
                </div>
              </div>

            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center opacity-50">
              <Shield className="w-16 h-16 mb-4 text-white/20" />
              <p className="text-sm font-mono tracking-widest uppercase">Select an indicator to view its profile</p>
            </div>
          )}
        </GlassPanel>
      </div>
    </div>
  );
}
