import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Upload, FileText, CheckCircle, AlertCircle, Loader2, X, ArrowRight, Database } from 'lucide-react';

const API = 'http://localhost:8001';

interface IngestionResult {
  total_records: number;
  parsed: number;
  failed: number;
  normalized: number;
  alerts_generated: number;
  source_type: string;
  filename: string;
}

export default function Ingestion() {
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<IngestionResult | null>(null);
  const [error, setError] = useState('');
  const [sourceType, setSourceType] = useState('');
  const [stats, setStats] = useState<any>(null);
  const [recentUploads, setRecentUploads] = useState<IngestionResult[]>([]);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      const res = await axios.get(`${API}/api/events/ingestion/stats`);
      setStats(res.data);
    } catch (e) {
      console.error(e);
    }
  };

  const handleUpload = async (file: File) => {
    setUploading(true);
    setError('');
    setResult(null);
    const formData = new FormData();
    formData.append('file', file);
    if (sourceType) {
      formData.append('source_type', sourceType);
    }
    try {
      const res = await axios.post(`${API}/api/events/upload`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const data: IngestionResult = res.data;
      setResult(data);
      setRecentUploads(prev => [data, ...prev].slice(0, 10));
      fetchStats();
    } catch (e: any) {
      setError(e.response?.data?.detail || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleUpload(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleUpload(file);
  };

  return (
    <div className="space-y-6 pb-12 max-w-[1200px] animate-in fade-in duration-500">
      <header className="mb-10">
        <h1 className="text-[28px] font-light tracking-tight text-white mb-2">Data Sources</h1>
        <p className="text-[14px] text-muted font-light">Ingest security telemetry from files and APIs</p>
      </header>

      {/* Ingestion Stats */}
      {stats && (
        <div className="grid grid-cols-5 gap-4">
          {[
            { label: 'Total Events', value: stats.total_events, color: 'text-primary' },
            { label: 'Total Alerts', value: stats.total_alerts, color: 'text-critical' },
            { label: 'Open Cases', value: stats.total_cases, color: 'text-high' },
            { label: 'IOCs Tracked', value: stats.total_iocs, color: 'text-medium' },
            { label: 'Sources', value: Object.keys(stats.by_source || {}).length, color: 'text-success' },
          ].map((stat, i) => (
            <div key={i} className="glass-panel p-5">
              <div className="text-[10px] text-muted uppercase tracking-widest mb-2">{stat.label}</div>
              <div className={`text-[28px] font-light ${stat.color}`}>{stat.value}</div>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-3 gap-5">
        {/* Upload Area */}
        <div className="col-span-2">
          <div
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileRef.current?.click()}
            className={`glass-panel p-12 flex flex-col items-center justify-center cursor-pointer transition-all min-h-[300px] ${
              dragging ? 'border-primary/50 bg-primary/5' : 'hover:border-white/15'
            }`}
          >
            <input ref={fileRef} type="file" accept=".csv,.json,.txt,.log" className="hidden" onChange={handleFileChange} />
            {uploading ? (
              <div className="flex flex-col items-center gap-4">
                <Loader2 size={32} className="text-primary animate-spin" />
                <span className="text-[14px] text-muted">Processing file...</span>
              </div>
            ) : (
              <>
                <div className="w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center mb-5">
                  <Upload size={24} className="text-primary" />
                </div>
                <h3 className="text-[16px] text-white font-medium mb-2">Upload Security Logs</h3>
                <p className="text-[13px] text-muted mb-4 text-center">
                  Drag and drop a file here, or click to browse
                </p>
                <div className="flex gap-2">
                  {['CSV', 'JSON', 'TXT', 'LOG'].map(ext => (
                    <span key={ext} className="text-[10px] px-2.5 py-1 rounded bg-white/5 text-muted border border-white/10 uppercase tracking-wider">
                      {ext}
                    </span>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Source Type Selection */}
          <div className="mt-4 glass-panel p-5">
            <div className="text-[11px] text-muted uppercase tracking-widest mb-3 font-medium">Source Type (auto-detected if blank)</div>
            <div className="flex gap-2 flex-wrap">
              {['', 'sysmon', 'wazuh', 'windows_event', 'json', 'csv', 'txt'].map(st => (
                <button key={st} onClick={() => setSourceType(st)}
                  className={`px-3 py-1.5 rounded-lg text-[12px] font-medium border transition-all ${
                    sourceType === st
                      ? 'bg-primary/15 text-primary border-primary/30'
                      : 'bg-white/3 text-muted border-white/8 hover:bg-white/5'
                  }`}
                >{st || 'Auto-detect'}</button>
              ))}
            </div>
          </div>

          {/* Result */}
          {error && (
            <div className="mt-4 glass-panel p-5 border-critical/30 bg-critical/5">
              <div className="flex items-center gap-3">
                <AlertCircle size={18} className="text-critical" />
                <span className="text-[13px] text-critical">{error}</span>
              </div>
            </div>
          )}

          {result && (
            <div className="mt-4 glass-panel p-6">
              <div className="flex items-center gap-3 mb-5">
                <CheckCircle size={20} className="text-success" />
                <h3 className="text-[15px] text-white font-medium">Ingestion Complete</h3>
              </div>
              <div className="grid grid-cols-2 gap-4 mb-5">
                <div className="bg-white/[0.02] border border-white/5 rounded-lg p-4">
                  <div className="text-[10px] text-muted uppercase tracking-widest mb-1">File</div>
                  <div className="text-[13px] text-white/90 font-medium">{result.filename}</div>
                </div>
                <div className="bg-white/[0.02] border border-white/5 rounded-lg p-4">
                  <div className="text-[10px] text-muted uppercase tracking-widest mb-1">Source Type</div>
                  <div className="text-[13px] text-white/90 font-medium uppercase">{result.source_type}</div>
                </div>
              </div>
              <div className="grid grid-cols-5 gap-3">
                {[
                  { label: 'Total', value: result.total_records, color: 'text-white' },
                  { label: 'Parsed', value: result.parsed, color: 'text-success' },
                  { label: 'Failed', value: result.failed, color: result.failed > 0 ? 'text-critical' : 'text-muted' },
                  { label: 'Normalized', value: result.normalized, color: 'text-primary' },
                  { label: 'Alerts', value: result.alerts_generated, color: result.alerts_generated > 0 ? 'text-critical' : 'text-muted' },
                ].map((stat, i) => (
                  <div key={i} className="bg-white/[0.02] border border-white/5 rounded-lg p-4 text-center">
                    <div className="text-[10px] text-muted uppercase tracking-widest mb-1">{stat.label}</div>
                    <div className={`text-[22px] font-light ${stat.color}`}>{stat.value}</div>
                  </div>
                ))}
              </div>
              <div className="flex gap-3 mt-5">
                <button onClick={() => navigate('/events')} className="btn-primary text-[13px] flex items-center gap-2">
                  <FileText size={14} /> View Events <ArrowRight size={14} />
                </button>
                <button onClick={() => navigate('/alerts')} className="btn-secondary text-[13px] flex items-center gap-2">
                  View Alerts <ArrowRight size={14} />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right Sidebar - Recent Uploads */}
        <div className="space-y-5">
          <div className="glass-panel p-6">
            <h3 className="text-[13px] font-medium text-white/90 mb-4 tracking-wide">Quick Stats</h3>
            {stats ? (
              <div className="space-y-3">
                <div className="text-[12px] text-muted">Events by Source</div>
                {Object.entries(stats.by_source || {}).map(([source, count]) => (
                  <div key={source} className="flex items-center justify-between text-[12px]">
                    <span className="text-white/80 font-mono">{source}</span>
                    <span className="text-muted">{String(count)}</span>
                  </div>
                ))}
                {Object.keys(stats.by_source || {}).length === 0 && (
                  <div className="text-[12px] text-muted italic">No data ingested yet</div>
                )}
              </div>
            ) : (
              <div className="text-[12px] text-muted">Loading...</div>
            )}
          </div>

          <div className="glass-panel p-6">
            <h3 className="text-[13px] font-medium text-white/90 mb-4 tracking-wide">Recent Uploads</h3>
            <div className="space-y-2">
              {recentUploads.length === 0 ? (
                <div className="text-[12px] text-muted italic">No uploads yet</div>
              ) : recentUploads.map((u, i) => (
                <div key={i} className="bg-white/[0.02] border border-white/5 rounded-lg p-3">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[12px] text-white/80 font-medium truncate max-w-[150px]">{u.filename}</span>
                    <span className="text-[10px] text-success uppercase">{u.source_type}</span>
                  </div>
                  <div className="text-[11px] text-muted">
                    {u.parsed} parsed, {u.alerts_generated} alerts
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="glass-panel p-6">
            <h3 className="text-[13px] font-medium text-white/90 mb-3 tracking-wide">Supported Formats</h3>
            <div className="space-y-2 text-[12px]">
              {[
                { ext: 'JSON', desc: 'JSON lines or arrays' },
                { ext: 'CSV', desc: 'Header-based columns' },
                { ext: 'TXT', desc: 'Log lines with IOC extraction' },
                { ext: 'LOG', desc: 'Sysmon/Wazuh/Windows XML' },
              ].map((f, i) => (
                <div key={i} className="flex items-center gap-2">
                  <FileText size={12} className="text-muted" />
                  <span className="text-white/80 font-mono w-10">{f.ext}</span>
                  <span className="text-muted">{f.desc}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
