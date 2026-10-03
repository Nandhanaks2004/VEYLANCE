import { useState, useEffect, useMemo } from "react";
import { Link as RouterLink, useSearchParams } from "react-router-dom";
import {
  Shield,
  Search,
  Loader2,
  Globe,
  Hash,
  Link,
  Server,
  FileText,
  Activity,
  Network,
  Cpu,
  Database,
  AlertCircle,
  Copy,
  Check
} from "lucide-react";
import { PageHeader } from "../components/common/PageHeader";
import { GlassPanel } from "../components/common/GlassPanel";
import { Badge } from "../components/common/Badge";
import apiClient from '../config/api';

interface IOC {
  id: string;
  ioc_type: string;
  ioc_value: string;
  first_seen: string;
  last_seen: string;
  related_events: string[];
  related_alerts: string[];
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
  unknown: "text-cyan-400 border-cyan-500/20 bg-cyan-500/10",
};

export default function ThreatIntelligence() {
  const [searchParams] = useSearchParams();
  const queryParam = searchParams.get('q') || '';

  const [iocs, setIocs] = useState<IOC[]>([]);
  const [loading, setLoading] = useState(true);
  const [_error, setError] = useState<string | null>(null);
  
  const [searchQuery, setSearchQuery] = useState(queryParam);
  const [selectedIocId, setSelectedIocId] = useState<string | null>(null);

  // OSINT State
  const [osintLookup, setOsintLookup] = useState("");
  const [osintData, setOsintData] = useState<any>(null);
  const [lookupState, setLookupState] = useState<"idle" | "searching" | "validating" | "enriching" | "results" | "error">("idle");
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const fetchIOCs = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get(`/api/iocs`);
      const rawData = Array.isArray(res.data) ? res.data : res.data.iocs || [];
      
      const enhanced: IOC[] = rawData.map((d: any) => {
        const events = d.related_events || [];
        const alerts = d.related_alerts || [];
        let rep: "malicious" | "suspicious" | "benign" | "unknown" = "unknown";
        let score = 0;
        let tags: string[] = [d.ioc_type.toUpperCase()];

        if (alerts.length > 0) { rep = "malicious"; score = 90 + Math.min(alerts.length * 2, 10); tags.push("High Confidence", "Active Threat"); }
        else if (events.length > 5) { rep = "suspicious"; score = 60 + Math.min(events.length, 29); tags.push("Anomalous Volume", "Investigating"); }
        else if (events.length > 0) { rep = "benign"; score = 20; tags.push("Known Entity"); }
        else { score = 0; tags.push("No Recent Activity"); }

        if (d.ioc_type === 'ip') tags.push("Infrastructure");
        if (d.ioc_type === 'hash') tags.push("Payload");

        return { id: d.id, ioc_type: d.ioc_type, ioc_value: d.ioc_value, first_seen: d.first_seen, last_seen: d.last_seen, related_events: events, related_alerts: alerts, reputation: rep, severityScore: score, tags };
      });
      
      setIocs(enhanced);
    } catch (err: any) {
      setError(err.response?.data?.detail || "Failed to load threat intelligence");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { 
    fetchIOCs(); 
  }, []);

  const handleOsintSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!osintLookup.trim()) return;
    
    setLookupState("validating");
    setLookupError(null);
    setOsintData(null);
    setSelectedIocId(null);
    
    try {
      setLookupState("enriching");
      const res = await apiClient.get(`/api/osint/${encodeURIComponent(osintLookup.trim())}`);
      setOsintData(res.data);
      setLookupState("results");
    } catch (err: any) {
      console.error(err);
      setLookupState("error");
      setLookupError(err.response?.data?.detail || "Failed to perform lookup");
    }
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const filteredIOCs = useMemo(() => {
    if (!searchQuery) return iocs;
    return iocs.filter(ioc => ioc.ioc_value.toLowerCase().includes(searchQuery.toLowerCase()) || ioc.id.toLowerCase().includes(searchQuery.toLowerCase()));
  }, [iocs, searchQuery]);

  const selectedIoc = useMemo(() => iocs.find(i => i.id === selectedIocId), [iocs, selectedIocId]);

  const getVerdictAndExplanation = (data: any) => {
    if (!data) return { verdict: 'UNKNOWN', reason: 'No data available' };
    
    const internal = data.internal_context;
    let maliciousHits = 0;
    let knownLegit = false;
    
    // Check OSINT summary
    if (data.summary) {
      maliciousHits = data.summary.malicious_hits || 0;
      // Google DNS or other providers might imply legitimacy if standard domain
      if (data.indicator === '8.8.8.8' || data.indicator?.endsWith('google.com')) knownLegit = true;
    }
    
    // Check Internal Context
    const internalAlerts = internal?.related_alerts?.length || 0;
    const internalEvents = internal?.related_events?.length || 0;

    if (maliciousHits > 0) {
      return { verdict: 'MALICIOUS', reason: `Flagged by ${maliciousHits} external security vendors.` };
    }
    if (internalAlerts > 0) {
      return { verdict: 'MALICIOUS', reason: `Associated with ${internalAlerts} internal SOC alerts.` };
    }
    if (knownLegit || data.summary?.reputation > 80) {
      return { verdict: 'LEGITIMATE', reason: 'High reputation and confirmed benign by vendors.' };
    }
    if (internalEvents > 50) {
      return { verdict: 'SUSPICIOUS', reason: `High internal event volume (${internalEvents} events) but no explicit malicious flags.` };
    }
    if (internalEvents > 0) {
      return { verdict: 'UNKNOWN', reason: `Present in internal telemetry (${internalEvents} events), but lacking conclusive threat intelligence.` };
    }
    if (data.summary && maliciousHits === 0) {
       return { verdict: 'UNKNOWN', reason: 'External lookup succeeded but returned no conclusive results.' };
    }

    return { verdict: 'UNKNOWN', reason: 'Insufficient evidence to determine verdict.' };
  };

  const renderSourceStatus = (status: string) => {
    switch (status) {
      case 'SUCCESS': return <span className="text-[9px] border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 px-2 rounded-full">REAL</span>;
      case 'MOCK': return <span className="text-[9px] border border-blue-500/30 bg-blue-500/10 text-blue-400 px-2 rounded-full">MOCK</span>;
      case 'TIMEOUT': return <span className="text-[9px] border border-amber-500/30 bg-amber-500/10 text-amber-400 px-2 rounded-full">TIMEOUT</span>;
      case 'ERROR': return <span className="text-[9px] border border-red-500/30 bg-red-500/10 text-red-400 px-2 rounded-full">ERROR</span>;
      case 'UNAVAILABLE': return <span className="text-[9px] border border-gray-500/30 bg-gray-500/10 text-gray-400 px-2 rounded-full">UNAVAILABLE</span>;
      default: return <span className="text-[9px] border border-gray-500/30 bg-gray-500/10 text-gray-400 px-2 rounded-full">{status}</span>;
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
        <p className="text-sm text-muted font-mono tracking-widest uppercase">Initializing Knowledge Base...</p>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col space-y-6 animate-in fade-in duration-500">
      <header className="flex items-start justify-between">
        <PageHeader 
          overline="INTELLIGENCE & ENTITIES // KNOWLEDGE BASE"
          title={
            <>
              <Shield className="text-primary" size={28} />
              Threat Intelligence Sandbox
            </>
          }
          description="Investigate known internal indicators or perform real-time external OSINT enrichment in parallel."
        />
        
        {/* OSINT Lookup Bar */}
        <div className="flex flex-col items-end">
          <form onSubmit={handleOsintSearch} className="w-[450px]">
            <div className="relative group">
              <div className="absolute -inset-0.5 bg-gradient-to-r from-primary to-cyan-400 rounded-xl blur opacity-30 group-hover:opacity-50 transition duration-500"></div>
              <div className="relative flex items-center bg-black/80 rounded-xl border border-white/10 overflow-hidden">
                <Search className="w-5 h-5 text-muted ml-4" />
                <input
                  type="text"
                  placeholder="Lookup IP, Domain, or Hash globally..."
                  value={osintLookup}
                  onChange={(e) => setOsintLookup(e.target.value)}
                  className="w-full bg-transparent px-4 py-3 text-[14px] text-white placeholder:text-white/30 focus:outline-none"
                />
                <button type="submit" disabled={lookupState === "validating" || lookupState === "enriching"} className="px-6 py-3 bg-white/5 hover:bg-white/10 text-[12px] font-bold tracking-wider text-white uppercase transition-colors border-l border-white/10">
                  {lookupState === "validating" || lookupState === "enriching" ? <Loader2 className="w-4 h-4 animate-spin" /> : "Enrich"}
                </button>
              </div>
            </div>
          </form>
          {lookupState !== "idle" && lookupState !== "results" && lookupState !== "error" && (
             <div className="text-[10px] uppercase tracking-widest text-muted mt-2 font-mono flex items-center gap-2">
                <Loader2 className="w-3 h-3 animate-spin text-primary" />
                {lookupState}...
             </div>
          )}
          {lookupError && (
             <div className="text-[11px] text-red-400 mt-2 font-mono bg-red-500/10 px-3 py-1 rounded border border-red-500/20">
                {lookupError}
             </div>
          )}
        </div>
      </header>

      <div className="flex-1 flex gap-6 overflow-hidden h-[calc(100vh-200px)]">
        
        {/* Left Pane: Index / Search */}
        <div className="w-[350px] flex flex-col gap-4 h-full shrink-0">
          <GlassPanel className="p-4 shrink-0 border-primary/20">
            <h3 className="text-[11px] font-mono tracking-widest uppercase text-primary mb-3">Internal Artifacts</h3>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
              <input
                type="text"
                placeholder="Filter internal IOCs..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-black/40 border border-white/10 rounded-lg pl-10 pr-4 py-2 text-[13px] text-white placeholder:text-white/30 focus:outline-none focus:border-primary/50 transition-colors"
              />
            </div>
          </GlassPanel>

          <GlassPanel className="flex-1 overflow-y-auto custom-scrollbar p-2">
            <div className="flex flex-col gap-1">
              {filteredIOCs.map(ioc => (
                <button
                  key={ioc.id}
                  onClick={() => { setSelectedIocId(ioc.id); setOsintData(null); setLookupState("idle"); setLookupError(null); setOsintLookup(""); }}
                  className={`flex flex-col gap-2 p-3 rounded-xl text-left transition-all ${
                    selectedIocId === ioc.id
                      ? 'bg-primary/20 border border-primary/50 shadow-[0_0_15px_rgba(37,99,235,0.2)]' 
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
                  </div>
                  <div className="flex items-center gap-3 text-[10px] text-muted font-mono uppercase tracking-wider pl-8">
                    <span>Score: {ioc.severityScore}</span>
                  </div>
                </button>
              ))}
            </div>
          </GlassPanel>
        </div>

        {/* Right Pane: Threat Profile / OSINT Report */}
        <GlassPanel className="flex-1 overflow-y-auto custom-scrollbar relative p-8">
          {(osintData || selectedIoc) ? (
            <div className="max-w-4xl mx-auto animate-in slide-in-from-right-8 duration-500">
              
              {/* Profile Header */}
              <div className="flex items-start justify-between border-b border-white/10 pb-8 mb-8">
                <div>
                  <div className="flex items-center gap-3 mb-3">
                    {osintData && (
                      <Badge severity={osintData.summary?.malicious_hits > 0 ? 'critical' : 'low'}>
                        OSINT ENRICHED
                      </Badge>
                    )}
                    {(() => {
                      const context = osintData || { internal_context: selectedIoc };
                      const { verdict, reason } = getVerdictAndExplanation(context);
                      const severity = verdict === 'MALICIOUS' ? 'critical' : verdict === 'SUSPICIOUS' ? 'high' : verdict === 'LEGITIMATE' ? 'success' : 'low';
                      return (
                        <>
                          <Badge severity={severity}>
                            {verdict}
                          </Badge>
                          <span className="text-[11px] text-muted max-w-[400px] truncate" title={reason}>
                            {reason}
                          </span>
                        </>
                      );
                    })()}
                  </div>
                  <h2 className="text-3xl font-mono text-white tracking-tight break-all flex items-center gap-4">
                    {osintData ? <Globe className="text-primary" /> : <Shield className="text-primary" />} 
                    {osintData?.indicator || (osintData?.internal_context || selectedIoc)?.ioc_value}
                    <button onClick={() => handleCopy(osintData?.indicator || (osintData?.internal_context || selectedIoc)?.ioc_value)} className="p-2 hover:bg-white/10 rounded transition-colors" title="Copy Indicator">
                      {copied ? <Check size={16} className="text-emerald-400" /> : <Copy size={16} className="text-muted" />}
                    </button>
                  </h2>
                </div>
              </div>

              {/* OSINT Block */}
              {osintData && (
                <div className="mb-12">
                  <h3 className="text-[13px] uppercase tracking-[0.2em] text-white mb-6 flex items-center gap-2 border-b border-white/10 pb-2">
                    <Globe size={16} className="text-primary" /> External Intelligence
                  </h3>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* VirusTotal */}
                    <div className="bg-black/40 border border-white/10 rounded-2xl p-6 relative overflow-hidden">
                      <div className="absolute -right-10 -top-10 w-40 h-40 bg-blue-500/10 rounded-full blur-3xl" />
                      <h3 className="text-[11px] uppercase tracking-[0.2em] text-white/50 mb-6 flex items-center gap-2">
                        <Shield size={14} className="text-blue-400" /> VIRUSTOTAL ENGINE
                        <div className="ml-auto">{renderSourceStatus(osintData.sources.VirusTotal.status)}</div>
                      </h3>
                      {osintData.sources.VirusTotal.status === 'ERROR' || osintData.sources.VirusTotal.status === 'TIMEOUT' ? (
                        <div className="flex items-center justify-center h-32 flex-col gap-2 opacity-60">
                          <AlertCircle className="text-red-400" />
                          <span className="text-xs text-muted">{osintData.sources.VirusTotal.message || 'Lookup failed'}</span>
                        </div>
                      ) : osintData.sources.VirusTotal.data?.attributes?.last_analysis_stats || osintData.sources.VirusTotal.data?.data?.[0]?.attributes?.last_analysis_stats ? (
                        (() => {
                          const attrs = osintData.sources.VirusTotal.data.attributes || osintData.sources.VirusTotal.data.data[0].attributes;
                          const stats = attrs.last_analysis_stats;
                          return (
                            <div className="flex items-center gap-6">
                              <div className="relative flex items-center justify-center w-32 h-32">
                                <svg className="w-full h-full transform -rotate-90">
                                  <circle cx="64" cy="64" r="56" stroke="currentColor" strokeWidth="8" fill="transparent" className="text-white/5" />
                                  <circle cx="64" cy="64" r="56" stroke="currentColor" strokeWidth="8" fill="transparent"
                                    strokeDasharray={351.8}
                                    strokeDashoffset={351.8 - (351.8 * stats.malicious) / (stats.malicious + stats.undetected)}
                                    className={stats.malicious > 0 ? "text-red-500" : "text-emerald-500"} 
                                  />
                                </svg>
                                <div className="absolute flex flex-col items-center">
                                  <span className="text-3xl font-light text-white">{stats.malicious}</span>
                                  <span className="text-[10px] text-muted">/ {stats.malicious + stats.undetected}</span>
                                </div>
                              </div>
                              <div className="flex-1 space-y-3">
                                <div className="flex justify-between items-center pb-2 border-b border-white/5">
                                  <span className="text-[12px] text-muted">Malicious</span>
                                  <span className="text-[13px] text-red-400 font-mono">{stats.malicious}</span>
                                </div>
                                <div className="flex justify-between items-center pb-2 border-b border-white/5">
                                  <span className="text-[12px] text-muted">Suspicious</span>
                                  <span className="text-[13px] text-amber-400 font-mono">{stats.suspicious}</span>
                                </div>
                                <div className="flex justify-between items-center">
                                  <span className="text-[12px] text-muted">Undetected</span>
                                  <span className="text-[13px] text-emerald-400 font-mono">{stats.undetected}</span>
                                </div>
                              </div>
                            </div>
                          )
                        })()
                      ) : (
                        <div className="flex items-center justify-center h-32 flex-col gap-2 opacity-60">
                          <span className="text-xs text-muted">No analysis available</span>
                        </div>
                      )}
                    </div>
                    
                    {/* Shodan Info */}
                    <div className="bg-black/40 border border-white/10 rounded-2xl p-6">
                      <h3 className="text-[11px] uppercase tracking-[0.2em] text-white/50 mb-6 flex items-center gap-2">
                        <Database size={14} className="text-orange-400" /> SHODAN INTERNET DB
                        <div className="ml-auto">{renderSourceStatus(osintData.sources.Shodan.status)}</div>
                      </h3>
                      {osintData.sources.Shodan.status === 'ERROR' || osintData.sources.Shodan.status === 'TIMEOUT' ? (
                        <div className="flex items-center justify-center h-32 flex-col gap-2 opacity-60">
                          <AlertCircle className="text-red-400" />
                          <span className="text-xs text-muted">{osintData.sources.Shodan.message || 'Lookup failed'}</span>
                        </div>
                      ) : osintData.sources.Shodan.status === 'UNAVAILABLE' ? (
                        <div className="flex items-center justify-center h-32 flex-col gap-2 opacity-60">
                          <span className="text-xs text-muted">Not applicable for this indicator type</span>
                        </div>
                      ) : osintData.sources.Shodan.data ? (
                        <div className="space-y-4">
                          <div>
                            <div className="text-[10px] uppercase tracking-widest text-muted mb-2">Open Ports</div>
                            <div className="flex flex-wrap gap-2">
                              {osintData.sources.Shodan.data.ports?.map((p: number) => (
                                <span key={p} className="px-2 py-1 bg-white/5 border border-white/10 rounded text-[11px] font-mono text-white/80">
                                  {p}
                                </span>
                              ))}
                            </div>
                          </div>
                          {osintData.sources.Shodan.data.hostnames?.length > 0 && (
                            <div>
                              <div className="text-[10px] uppercase tracking-widest text-muted mb-2">Resolved Hostnames</div>
                              <div className="flex flex-col gap-1">
                                {osintData.sources.Shodan.data.hostnames.map((h: string) => (
                                  <div key={h} className="text-[12px] text-white/80 font-mono flex items-center gap-2">
                                    <Link size={10} className="text-muted" /> {h}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="flex items-center justify-center h-32 flex-col gap-2 opacity-60">
                          <span className="text-xs text-muted">No data found in Shodan</span>
                        </div>
                      )}
                    </div>
                    
                    {/* DNS Info */}
                    <div className="bg-black/40 border border-white/10 rounded-2xl p-6">
                      <h3 className="text-[11px] uppercase tracking-[0.2em] text-white/50 mb-6 flex items-center gap-2">
                        <Network size={14} className="text-cyan-400" /> DNS RESOLUTION
                        <div className="ml-auto">{renderSourceStatus(osintData.sources.GoogleDNS.status)}</div>
                      </h3>
                      {osintData.sources.GoogleDNS.status === 'ERROR' || osintData.sources.GoogleDNS.status === 'TIMEOUT' ? (
                        <div className="flex items-center justify-center h-32 flex-col gap-2 opacity-60">
                          <AlertCircle className="text-red-400" />
                          <span className="text-xs text-muted">{osintData.sources.GoogleDNS.message || 'Lookup failed'}</span>
                        </div>
                      ) : osintData.sources.GoogleDNS.status === 'UNAVAILABLE' ? (
                        <div className="flex items-center justify-center h-32 flex-col gap-2 opacity-60">
                          <span className="text-xs text-muted">Not applicable</span>
                        </div>
                      ) : osintData.sources.GoogleDNS.data?.Answer ? (
                        <div className="space-y-2">
                          {osintData.sources.GoogleDNS.data.Answer.map((ans: any, idx: number) => (
                            <div key={idx} className="flex justify-between items-center p-2 rounded bg-white/5 border border-white/5">
                              <span className="text-[11px] text-muted">Record {ans.type}</span>
                              <span className="text-[12px] font-mono text-white/90 truncate max-w-[200px]">{ans.data}</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="flex items-center justify-center h-32 flex-col gap-2 opacity-60">
                          <span className="text-xs text-muted">No DNS resolution</span>
                        </div>
                      )}
                    </div>
                  </div>
                  
                  {/* Detailed Technical Threat Report */}
                  <div className="border border-white/10 rounded-xl overflow-hidden bg-black/30 mt-6">
                    <div className="bg-white/5 px-4 py-3 border-b border-white/10 flex items-center gap-2">
                      <Cpu size={14} className="text-muted" />
                      <span className="text-[11px] uppercase tracking-widest text-white/70">Raw OSINT Telemetry</span>
                    </div>
                    <div className="p-4 overflow-x-auto max-h-[250px] custom-scrollbar">
                      <pre className="text-[11px] font-mono text-white/60">
                        {JSON.stringify(osintData, null, 2)}
                      </pre>
                    </div>
                  </div>
                </div>
              )}

              {/* Internal Block */}
              {(osintData?.internal_context || (!osintData && selectedIoc)) && (() => {
                const internal = osintData?.internal_context || selectedIoc;
                return (
                  <div>
                    <h3 className="text-[13px] uppercase tracking-[0.2em] text-white mb-6 flex items-center gap-2 border-b border-white/10 pb-2">
                      <Shield size={16} className="text-primary" /> Internal SOC Context
                    </h3>
                    
                    <div className="grid grid-cols-2 gap-6 mb-10">
                      <div className="bg-black/30 border border-white/5 rounded-xl p-5">
                        <div className="text-[10px] uppercase tracking-[0.2em] text-muted mb-2">First Seen</div>
                        <div className="font-mono text-[13px] text-white">
                          {new Date(internal.first_seen).toLocaleString()}
                        </div>
                      </div>
                      <div className="bg-black/30 border border-white/5 rounded-xl p-5">
                        <div className="text-[10px] uppercase tracking-[0.2em] text-muted mb-2">Last Active</div>
                        <div className="font-mono text-[13px] text-white">
                          {new Date(internal.last_seen).toLocaleString()}
                        </div>
                      </div>
                    </div>

                    <h3 className="text-[11px] uppercase tracking-[0.2em] text-muted mb-4 flex items-center gap-2">
                      <Activity size={14} /> Platform Correlations
                    </h3>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="p-6 border border-white/10 rounded-xl bg-gradient-to-br from-primary/10 to-transparent">
                        <div className="text-4xl font-light text-white mb-2">{internal.related_events?.length || 0}</div>
                        <div className="text-[11px] text-primary uppercase tracking-wider">Associated Events</div>
                        <p className="text-[12px] text-muted mt-4">
                          This indicator was detected across {internal.related_events?.length || 0} distinct telemetry events within the environment.
                        </p>
                        {internal.related_events?.length > 0 && (
                          <div className="mt-4 flex flex-col gap-1 max-h-32 overflow-y-auto custom-scrollbar">
                             {internal.related_events.map((eid: string) => (
                                <RouterLink key={eid} to={`/timeline?q=${eid}`} className="text-[10px] font-mono text-primary/70 hover:text-primary underline underline-offset-2 truncate">
                                  {eid}
                                </RouterLink>
                             ))}
                          </div>
                        )}
                      </div>
                      
                      <div className="p-6 border border-white/10 rounded-xl bg-gradient-to-br from-red-500/10 to-transparent">
                        <div className="text-4xl font-light text-white mb-2">{internal.related_alerts?.length || 0}</div>
                        <div className="text-[11px] text-red-300 uppercase tracking-wider">Active Alerts</div>
                        <p className="text-[12px] text-muted mt-4">
                          This indicator directly triggered {internal.related_alerts?.length || 0} high-fidelity security alerts within active cases.
                        </p>
                        {internal.related_alerts?.length > 0 && (
                          <div className="mt-4 flex flex-col gap-1 max-h-32 overflow-y-auto custom-scrollbar">
                             {internal.related_alerts.map((aid: string) => (
                                <RouterLink key={aid} to={`/alerts/${aid}`} className="text-[10px] font-mono text-red-300/70 hover:text-red-300 underline underline-offset-2 truncate">
                                  {aid}
                                </RouterLink>
                             ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()}

            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center opacity-50">
              <Shield className="w-16 h-16 mb-4 text-white/20" />
              <p className="text-sm font-mono tracking-widest uppercase">Search OSINT or select an internal indicator</p>
            </div>
          )}
        </GlassPanel>
      </div>
    </div>
  );
}
