import { useState, useRef, useEffect } from 'react';
import { motion } from 'framer-motion';
import { UploadCloud, CheckCircle2, AlertCircle, FileJson, FileText, Settings, Server, ChevronRight, Play, Square } from 'lucide-react';
import axios from 'axios';
import { GlassPanel } from '../components/common/GlassPanel';
import { Badge } from '../components/common/Badge';
import { MetricCard } from '../components/common/MetricCard';

export default function DataSources() {
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [stats, setStats] = useState<any>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [monitorStatus, setMonitorStatus] = useState(false);
  const [injecting, setInjecting] = useState(false);

  useEffect(() => {
    // Check monitor status on mount
    axios.get('http://localhost:8001/api/monitor/status')
      .then(res => setMonitorStatus(res.data.running))
      .catch(console.error);
  }, []);

  const toggleMonitor = async () => {
    try {
      if (monitorStatus) {
        await axios.post('http://localhost:8001/api/monitor/stop');
        setMonitorStatus(false);
      } else {
        await axios.post('http://localhost:8001/api/monitor/start');
        setMonitorStatus(true);
      }
    } catch (e) {
      console.error('Failed to toggle monitor:', e);
    }
  };

  const injectScenario = async (scenario: string) => {
    setInjecting(true);
    setUploadStatus('idle');
    try {
      const res = await axios.post('http://localhost:8001/api/scenarios/inject', { scenario });
      setStats(res.data.stats);
      setUploadStatus('success');
    } catch (e) {
      console.error('Failed to inject scenario:', e);
      setUploadStatus('error');
    } finally {
      setInjecting(false);
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileUpload(e.dataTransfer.files[0]);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      handleFileUpload(e.target.files[0]);
    }
  };

  const handleFileUpload = async (file: File) => {
    setUploading(true);
    setUploadStatus('idle');
    setStats(null);
    
    const formData = new FormData();
    formData.append('file', file);
    
    try {
      const res = await axios.post('http://localhost:8001/api/events/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setStats(res.data.stats);
      setUploadStatus('success');
    } catch (error) {
      console.error("Upload failed", error);
      setUploadStatus('error');
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const connectors = [
    { name: 'Sysmon', type: 'JSON / XML', icon: <Server size={20} className="text-primary" />, status: 'Active' },
    { name: 'Wazuh', type: 'JSON', icon: <Settings size={20} className="text-cyan-400" />, status: 'Active' },
    { name: 'Windows Security', type: 'CSV / EVTX', icon: <FileText size={20} className="text-white/60" />, status: 'Active' },
    { name: 'Generic JSON', type: 'NDJSON', icon: <FileJson size={20} className="text-white/60" />, status: 'Active' },
  ];

  return (
    <div className="space-y-8 pb-12 max-w-[1200px] animate-in fade-in duration-500">
      <header className="mb-10">
        <h1 className="text-[28px] font-light tracking-tight text-white mb-2">Data Sources</h1>
        <p className="text-[14px] text-muted font-light">Ingest and process security telemetry via file upload or API</p>
      </header>

      <div className="grid grid-cols-3 gap-6">
        
        {/* Left Column: Upload Area */}
        <div className="col-span-2 space-y-6">
          <GlassPanel className="p-8">
            <h2 className="text-[14px] font-medium text-white mb-6 uppercase tracking-wider">Manual Ingestion</h2>
            
            <form onDragEnter={handleDrag} onSubmit={(e) => e.preventDefault()}>
              <input ref={fileInputRef} type="file" className="hidden" onChange={handleChange} accept=".json,.csv,.txt,.log" />
              
              <div 
                className={`relative border-2 border-dashed rounded-xl p-12 text-center transition-all ${
                  dragActive ? 'border-primary bg-primary/5' : 'border-white/10 hover:border-white/20 hover:bg-white/[0.02]'
                } ${uploading ? 'opacity-50 pointer-events-none' : 'cursor-pointer'}`}
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
              >
                <div className="flex flex-col items-center gap-4">
                  <div className={`p-4 rounded-full bg-white/5 border border-white/10 ${uploading ? 'animate-pulse' : ''}`}>
                    <UploadCloud size={32} className="text-primary" />
                  </div>
                  <div>
                    <p className="text-[16px] text-white font-medium mb-1">
                      {uploading ? 'Processing telemetry...' : 'Drag & drop log files here'}
                    </p>
                    <p className="text-[13px] text-muted">or click to browse from your computer</p>
                  </div>
                  <div className="text-[11px] text-muted/60 mt-4 font-mono">
                    Supported: Sysmon (JSON), Wazuh, standard JSON, CSV
                  </div>
                </div>
              </div>
            </form>

            {/* Results Area */}
            {uploadStatus === 'success' && stats && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-6 p-6 rounded-xl border border-success/30 bg-success/5">
                <div className="flex items-start gap-4">
                  <CheckCircle2 className="text-success shrink-0" size={24} />
                  <div className="w-full">
                    <h3 className="text-[14px] font-medium text-white mb-1">Ingestion Complete</h3>
                    <p className="text-[12px] text-muted mb-4 font-mono">Parser detected: {stats.source_type}</p>
                    
                    <div className="grid grid-cols-4 gap-4">
                      <div className="bg-black/20 rounded p-3 text-center border border-white/5">
                        <div className="text-[20px] text-white font-light">{stats.total_records}</div>
                        <div className="text-[10px] text-muted uppercase tracking-widest mt-1">Total Found</div>
                      </div>
                      <div className="bg-black/20 rounded p-3 text-center border border-white/5">
                        <div className="text-[20px] text-primary font-light">{stats.normalized}</div>
                        <div className="text-[10px] text-muted uppercase tracking-widest mt-1">Normalized</div>
                      </div>
                      <div className="bg-black/20 rounded p-3 text-center border border-white/5">
                        <div className="text-[20px] text-critical font-light">{stats.alerts_generated}</div>
                        <div className="text-[10px] text-muted uppercase tracking-widest mt-1">Alerts Created</div>
                      </div>
                      <div className="bg-black/20 rounded p-3 text-center border border-white/5">
                        <div className="text-[20px] text-white/50 font-light">{stats.failed}</div>
                        <div className="text-[10px] text-muted uppercase tracking-widest mt-1">Failed</div>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {uploadStatus === 'error' && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-6 p-4 rounded-xl border border-critical/30 bg-critical/5 flex items-center gap-3">
                <AlertCircle className="text-critical" size={20} />
                <span className="text-[13px] text-white">Failed to process the uploaded file. Check the format.</span>
              </motion.div>
            )}
          </GlassPanel>
          
          <div className="grid grid-cols-2 gap-6">
            <GlassPanel className="p-6">
              <h2 className="text-[14px] font-medium text-white mb-2 uppercase tracking-wider">Local Windows Agent</h2>
              <p className="text-[12px] text-muted mb-6">Real-time local Windows Security and Sysmon collection.</p>
              
              <button 
                onClick={toggleMonitor}
                className={`w-full py-3 rounded-xl border flex justify-center items-center gap-2 text-[13px] font-medium transition-all ${
                  monitorStatus 
                    ? 'bg-critical/10 border-critical/30 text-critical hover:bg-critical/20' 
                    : 'bg-primary/10 border-primary/30 text-primary hover:bg-primary/20'
                }`}
              >
                {monitorStatus ? <Square size={16} className="fill-current" /> : <Play size={16} className="fill-current" />}
                {monitorStatus ? 'STOP LIVE MONITORING' : 'START LIVE MONITORING'}
              </button>
            </GlassPanel>
            
            <GlassPanel className="p-6">
              <h2 className="text-[14px] font-medium text-white mb-2 uppercase tracking-wider">Scenario Injector</h2>
              <p className="text-[12px] text-muted mb-6">Instantly simulate attack flows for testing.</p>
              
              <div className="space-y-3">
                <button 
                  disabled={injecting}
                  onClick={() => injectScenario('A')}
                  className="w-full py-2 px-4 rounded border border-white/10 bg-white/5 hover:bg-white/10 text-white text-[12px] text-left transition-colors flex justify-between items-center"
                >
                  <span>Inject Scenario A (Account Compromise)</span>
                  <ChevronRight size={14} className="text-muted" />
                </button>
                <button 
                  disabled={injecting}
                  onClick={() => injectScenario('B')}
                  className="w-full py-2 px-4 rounded border border-white/10 bg-white/5 hover:bg-white/10 text-white text-[12px] text-left transition-colors flex justify-between items-center"
                >
                  <span>Inject Scenario B (VPN Anomaly)</span>
                  <ChevronRight size={14} className="text-muted" />
                </button>
              </div>
            </GlassPanel>
          </div>
        </div>

        {/* Right Column: Supported Connectors */}
        <div className="col-span-1 space-y-6">
          <GlassPanel className="p-6">
            <h2 className="text-[12px] font-medium text-muted uppercase tracking-wider mb-6">Active Parsers</h2>
            
            <div className="space-y-3">
              {connectors.map((c, i) => (
                <div key={i} className="flex items-center justify-between p-3 rounded-lg border border-white/5 bg-white/[0.02] hover:bg-white/[0.04] transition-colors cursor-default group">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-black/40 rounded border border-white/5 group-hover:border-white/10 transition-colors">
                      {c.icon}
                    </div>
                    <div>
                      <div className="text-[13px] font-medium text-white/90">{c.name}</div>
                      <div className="text-[11px] text-muted font-mono">{c.type}</div>
                    </div>
                  </div>
                  <Badge severity="NEW" dot={false}>Ready</Badge>
                </div>
              ))}
            </div>
            
            <div className="mt-8 pt-6 border-t border-white/10">
              <h3 className="text-[11px] font-medium text-white/70 uppercase tracking-widest mb-3">API Ingestion</h3>
              <p className="text-[12px] text-muted mb-4 leading-relaxed">
                Send events directly to the platform via HTTP POST for real-time telemetry streaming.
              </p>
              <div className="bg-black/40 border border-white/5 rounded-md p-3 font-mono text-[11px] text-muted flex items-center justify-between">
                <span>POST /api/events/ingest</span>
                <ChevronRight size={14} className="text-primary/50" />
              </div>
            </div>
          </GlassPanel>
        </div>

      </div>
    </div>
  );
}
