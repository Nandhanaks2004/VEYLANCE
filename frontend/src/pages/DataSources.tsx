import { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  UploadCloud, CheckCircle2, AlertCircle, FileJson, FileText,
  Settings, Server, ChevronRight
} from 'lucide-react';

import { GlassPanel } from '../components/common/GlassPanel';
import { Badge } from '../components/common/Badge';
import { PageHeader } from '../components/common/PageHeader';
import apiClient from '../config/api';

export default function DataSources() {
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading]   = useState(false);
  const [uploadStatus, setUploadStatus] = useState<'idle'|'success'|'error'>('idle');
  const [stats, setStats]           = useState<any>(null);
  const fileInputRef                = useRef<HTMLInputElement>(null);
  const [injecting, setInjecting]   = useState(false);

  const handleDrag = (e: React.DragEvent) => { e.preventDefault(); e.stopPropagation(); setDragActive(e.type==='dragenter'||e.type==='dragover'); };
  const handleDrop = (e: React.DragEvent) => { e.preventDefault(); e.stopPropagation(); setDragActive(false); if(e.dataTransfer.files?.[0]) handleFileUpload(e.dataTransfer.files[0]); };
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => { if(e.target.files?.[0]) handleFileUpload(e.target.files[0]); };

  const handleFileUpload = async (file: File) => {
    setUploading(true); setUploadStatus('idle'); setStats(null);
    const fd = new FormData(); fd.append('file', file);
    try { const r = await apiClient.post('/api/events/upload', fd, { headers: {'Content-Type':'multipart/form-data'} }); setStats(r.data.stats); setUploadStatus('success'); }
    catch { setUploadStatus('error'); }
    finally { setUploading(false); if(fileInputRef.current) fileInputRef.current.value=''; }
  };

  const injectScenario = async (scenario: string) => {
    setInjecting(true); setUploadStatus('idle');
    try { const r = await apiClient.post('/api/scenarios/inject', { scenario }); setStats(r.data.stats); setUploadStatus('success'); }
    catch { setUploadStatus('error'); }
    finally { setInjecting(false); }
  };

  const connectors = [
    { name:'Sysmon', type:'JSON / XML', icon:<Server size={18} className="text-primary"/>},
    { name:'Wazuh', type:'JSON', icon:<Settings size={18} className="text-cyan-400"/>},
    { name:'Windows Security', type:'CSV / EVTX', icon:<FileText size={18} className="text-white/60"/>},
    { name:'Generic JSON', type:'NDJSON', icon:<FileJson size={18} className="text-white/60"/>},
  ];

  return (
    <div className="space-y-8 pb-12 max-w-[1300px] animate-in fade-in duration-500">
      <PageHeader overline="TELEMETRY SOURCES" title="Telemetry Ingestion" description="Replay security data or generate controlled SOC scenarios for investigation." />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="col-span-1 lg:col-span-2 space-y-6">

          {/* ── Manual Ingestion ── */}
          <GlassPanel className="p-4 sm:p-6">
            <h2 className="text-[14px] font-medium text-white mb-5 uppercase tracking-wider">Upload Security Logs</h2>
            <form onDragEnter={handleDrag} onSubmit={e=>e.preventDefault()}>
              <input ref={fileInputRef} type="file" className="hidden" onChange={handleChange} accept=".json,.csv,.txt,.log"/>
              <div className={`relative border-2 border-dashed rounded-xl p-6 sm:p-10 text-center transition-all ${dragActive ? 'border-primary bg-primary/5':'border-white/10 hover:border-white/20 hover:bg-white/[0.02]'} ${uploading ? 'opacity-50 pointer-events-none':'cursor-pointer'}`}
                onDragEnter={handleDrag} onDragLeave={handleDrag} onDragOver={handleDrag} onDrop={handleDrop}
                onClick={()=>fileInputRef.current?.click()}>
                <div className="flex flex-col items-center gap-3">
                  <div className={`p-4 rounded-full bg-white/5 border border-white/10 ${uploading ? 'animate-pulse':''}`}><UploadCloud size={28} className="text-primary"/></div>
                  <div>
                    <p className="text-[15px] text-white font-medium mb-1">{uploading ? 'Processing...':'Drop log files here'}</p>
                    <p className="text-[12px] text-muted">or click to browse</p>
                  </div>
                  <div className="text-[10px] text-muted/50 font-mono">Sysmon JSON · Wazuh · CSV · NDJSON</div>
                </div>
              </div>
            </form>
            <AnimatePresence>
              {uploadStatus==='success' && stats && (
                <motion.div initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} exit={{opacity:0}} className="mt-4 p-5 rounded-xl border border-success/30 bg-success/5">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="text-success shrink-0" size={20}/>
                    <div className="w-full">
                      <h3 className="text-[13px] font-medium text-white mb-1">Ingestion Complete</h3>
                      {stats.source_type && <p className="text-[11px] text-muted mb-3 font-mono">Parser: {stats.source_type}</p>}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {[['Total',stats.total_records||stats.total,'text-white'],['Normalized',stats.normalized,'text-primary'],['Alerts',stats.alerts_generated,'text-critical'],['Failed',stats.failed,'text-white/40']].map(([l,v,c])=>(
                          <div key={String(l)} className="bg-black/20 rounded-lg p-3 text-center border border-white/5">
                            <div className={`text-[18px] font-light ${c}`}>{String(v) || '—'}</div>
                            <div className="text-[10px] text-muted uppercase tracking-widest mt-1">{l}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
              {uploadStatus==='error' && (
                <motion.div initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} exit={{opacity:0}} className="mt-4 p-4 rounded-xl border border-critical/30 bg-critical/5 flex items-center gap-3">
                  <AlertCircle className="text-critical" size={18}/><span className="text-[12px] text-white">Failed to process file. Check format.</span>
                </motion.div>
              )}
            </AnimatePresence>
          </GlassPanel>

          {/* ── Scenario Injector ── */}
          <GlassPanel className="p-4 sm:p-6">
            <h2 className="text-[14px] font-medium text-white mb-2 uppercase tracking-wider">Synthetic / Scenario Telemetry</h2>
            <p className="text-[12px] text-muted mb-5">Simulate attack flows for training and platform demonstration.</p>
            <div className="space-y-2">
              {[{id:'A',label:'Scenario A — Account Compromise',desc:'5× Auth Fail → Brute Force → PowerShell → Payload Drop'},{id:'B',label:'Scenario B — VPN Anomaly',desc:'Legit VPN → Impossible Travel Detection'}].map(s=>(
                <button key={s.id} disabled={injecting} onClick={()=>injectScenario(s.id)}
                  className="w-full py-3 px-4 rounded-lg border border-white/10 bg-white/[0.02] hover:bg-white/[0.05] text-white text-[12px] text-left transition-all flex justify-between items-center gap-4 group disabled:opacity-50">
                  <div>
                    <div className="font-medium group-hover:text-primary transition-colors">{s.label}</div>
                    <div className="text-[10px] text-muted mt-0.5">{s.desc}</div>
                  </div>
                  <ChevronRight size={14} className="text-muted shrink-0 group-hover:text-primary transition-colors"/>
                </button>
              ))}
            </div>
          </GlassPanel>
        </div>

        {/* ── Right Column ── */}
        <div className="col-span-1 space-y-5">
          <GlassPanel className="p-6">
            <h2 className="text-[12px] font-medium text-muted uppercase tracking-wider mb-5">Active Parsers</h2>
            <div className="space-y-2">
              {connectors.map((c,i)=>(
                <div key={i} className="flex items-center justify-between p-3 rounded-lg border border-white/5 bg-white/[0.02] hover:bg-white/[0.04] transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-black/40 rounded border border-white/5">{c.icon}</div>
                    <div><div className="text-[12px] font-medium text-white/90">{c.name}</div><div className="text-[10px] text-muted font-mono">{c.type}</div></div>
                  </div>
                  <Badge severity="NEW" dot={false}>Ready</Badge>
                </div>
              ))}
            </div>
            <div className="mt-5 pt-5 border-t border-white/10">
              <h3 className="text-[11px] font-medium text-white/70 uppercase tracking-widest mb-2">API Ingestion</h3>
              <div className="bg-black/40 border border-white/5 rounded-lg p-3 font-mono text-[11px] text-muted flex items-center justify-between">
                <span>POST /api/events/upload</span><ChevronRight size={14} className="text-primary/50"/>
              </div>
            </div>
          </GlassPanel>
        </div>
      </div>
    </div>
  );
}
