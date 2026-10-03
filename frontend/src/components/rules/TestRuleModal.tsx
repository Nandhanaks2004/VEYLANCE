import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Play, CheckCircle2, XCircle } from 'lucide-react';
import apiClient from '../../config/api';

interface TestRuleModalProps {
  rule: any;
  onClose: () => void;
}

export function TestRuleModal({ rule, onClose }: TestRuleModalProps) {
  // Prevent body scrolling when modal is open
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = 'unset'; };
  }, []);

  const getDefaultEvent = (r: any) => {
    try {
      const cond = JSON.parse(r.detection_logic);
      if (cond.type === 'impossible_travel' || cond.event_type === 'vpn_session') {
        return '{\n  "event_type": "vpn_session",\n  "username": "admin",\n  "source_ip": "203.0.113.5",\n  "action": "built"\n}';
      }
      if (cond.type === 'sequence') {
        const t = cond.sequence?.[0]?.event_type || "authentication_failure";
        return `{\n  "event_type": "${t}",\n  "username": "admin",\n  "hostname": "DC-01"\n}`;
      }
      if (cond.event_type) {
        return `{\n  "event_type": "${cond.event_type}",\n  "username": "sysadmin",\n  "source_ip": "10.0.0.5"\n}`;
      }
    } catch {}
    return '{\n  "event_type": "network_connection",\n  "destination_ip": "192.168.1.105",\n  "username": "admin",\n  "source_ip": "10.0.0.5"\n}';
  };

  const [eventData, setEventData] = useState<string>(getDefaultEvent(rule));
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleTest = async () => {
    try {
      setLoading(true);
      setError('');
      setResult(null);
      
      const parsedEvent = JSON.parse(eventData);
      const res = await apiClient.post(`/api/rules/${rule.rule_id}/test`, parsedEvent);
      setResult(res.data);
    } catch (e: any) {
      if (e instanceof SyntaxError) {
        setError('Invalid JSON in sample event');
      } else {
        let errDetail = e.response?.data?.detail;
        if (typeof errDetail === 'object') errDetail = JSON.stringify(errDetail);
        setError(errDetail || e.message || 'Failed to test rule');
      }
    } finally {
      setLoading(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="glass-panel max-w-4xl w-full p-6 relative max-h-[90vh] overflow-y-auto custom-scrollbar z-[101]">
        <button onClick={onClose} className="absolute top-4 right-4 text-muted hover:text-white">
          <X size={20} />
        </button>
        
        <h2 className="text-xl font-medium text-white mb-2">Test Detection Rule</h2>
        <div className="text-[13px] text-muted mb-6">Testing rule: <span className="text-white font-medium">{rule.name}</span> ({rule.rule_id})</div>
        
        <div className="grid grid-cols-2 gap-6">
          {/* Left column: Input */}
          <div className="space-y-4">
            <div>
              <label className="block text-[11px] text-muted uppercase tracking-wider mb-2">Sample Event Payload (JSON)</label>
              <textarea 
                value={eventData} 
                onChange={e => setEventData(e.target.value)} 
                className="w-full h-[300px] bg-black/40 border border-white/10 rounded px-3 py-2 text-sm text-white font-mono focus:outline-none focus:border-primary/50" 
              />
            </div>
            
            <button 
              onClick={handleTest} 
              disabled={loading}
              className="w-full py-2 bg-primary/20 text-primary border border-primary/30 rounded flex items-center justify-center gap-2 hover:bg-primary/30 transition-colors disabled:opacity-50"
            >
              <Play size={16} fill="currentColor" /> {loading ? 'Running...' : 'Run Evaluation'}
            </button>
            
            {error && (
              <div className="p-3 bg-critical/10 border border-critical/20 rounded text-[13px] text-critical">
                {error}
              </div>
            )}
          </div>

          {/* Right column: Results */}
          <div className="space-y-4">
            <div className="text-[11px] text-muted uppercase tracking-wider mb-2">Evaluation Result</div>
            
            {result ? (
              <div className="space-y-4">
                <div className={`p-4 rounded border flex items-start gap-3 ${result.matched ? 'bg-success/10 border-success/30' : 'bg-critical/10 border-critical/30'}`}>
                  {result.matched ? (
                    <CheckCircle2 className="text-success mt-0.5" size={18} />
                  ) : (
                    <XCircle className="text-critical mt-0.5" size={18} />
                  )}
                  <div>
                    <div className={`text-[14px] font-medium mb-1 ${result.matched ? 'text-success' : 'text-critical'}`}>
                      {result.matched ? 'RULE MATCHED' : 'NO MATCH'}
                    </div>
                    <div className="text-[13px] text-white/90 leading-relaxed">
                      {result.explanation}
                    </div>
                  </div>
                </div>

                <div className="glass-panel p-4 space-y-3">
                  <h3 className="text-[11px] text-primary uppercase tracking-wider font-medium">Evaluated Values</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <div className="text-[10px] text-muted uppercase mb-1">Expected</div>
                      <pre className="text-[11px] text-white/80 bg-black/40 p-2 rounded whitespace-pre-wrap overflow-x-auto">
                        {JSON.stringify(result.expected_values, null, 2)}
                      </pre>
                    </div>
                    <div>
                      <div className="text-[10px] text-muted uppercase mb-1">Actual</div>
                      <pre className="text-[11px] text-white/80 bg-black/40 p-2 rounded whitespace-pre-wrap overflow-x-auto">
                        {JSON.stringify(result.actual_values, null, 2)}
                      </pre>
                    </div>
                  </div>
                </div>

                {result.alert_preview && (
                  <div className="glass-panel p-4">
                    <h3 className="text-[11px] text-high uppercase tracking-wider font-medium mb-2">Alert Preview</h3>
                    <pre className="text-[11px] text-white/80 bg-black/40 p-2 rounded whitespace-pre-wrap overflow-x-auto border border-high/20">
                      {JSON.stringify(result.alert_preview, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            ) : (
              <div className="h-[300px] border border-white/5 border-dashed rounded flex items-center justify-center text-muted text-[13px]">
                Run an evaluation to see results
              </div>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
