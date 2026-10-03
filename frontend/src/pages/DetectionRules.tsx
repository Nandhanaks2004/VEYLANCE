import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { Shield, AlertTriangle, Target, ExternalLink, Plus, X } from 'lucide-react';
import { apiClient, WS_BASE_URL } from '../config/api';
import { useNavigate } from 'react-router-dom';
import { TestRuleModal } from '../components/rules/TestRuleModal';
import { PageHeader } from '../components/common/PageHeader';

interface DetectionRule {
  rule_id: string;
  name: string;
  description: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  mitre_technique: string;
  mitre_name: string;
  detection_logic: string;
  enabled: boolean;
}

const DETECTION_RULES: DetectionRule[] = [
  {
    rule_id: 'RULE-001',
    name: 'Multiple Authentication Failures',
    description: 'Detects 5+ failed authentication attempts within a 90-second window against the same account.',
    severity: 'HIGH',
    mitre_technique: 'T1110',
    mitre_name: 'Brute Force',
    detection_logic: '5+ failures in 90s window',
    enabled: true,
  },
  {
    rule_id: 'RULE-002',
    name: 'Brute Force Followed By Success',
    description: 'Identifies brute force patterns where 3+ authentication failures are immediately followed by a successful login within 120 seconds.',
    severity: 'CRITICAL',
    mitre_technique: 'T1110',
    mitre_name: 'Brute Force',
    detection_logic: '3+ failures then success in 120s',
    enabled: true,
  },
  {
    rule_id: 'RULE-003',
    name: 'Suspicious PowerShell Execution',
    description: 'Flags PowerShell executions with suspicious flags such as -ExecutionPolicy Bypass, -EncodedCommand, -WindowStyle Hidden, or Invoke-Expression.',
    severity: 'HIGH',
    mitre_technique: 'T1059.001',
    mitre_name: 'PowerShell',
    detection_logic: 'PowerShell with suspicious flags',
    enabled: true,
  },
  {
    rule_id: 'RULE-004',
    name: 'Encoded PowerShell',
    description: 'Detects execution of PowerShell with Base64-encoded command arguments, commonly used to obfuscate malicious payloads.',
    severity: 'CRITICAL',
    mitre_technique: 'T1059.001',
    mitre_name: 'PowerShell',
    detection_logic: 'Encoded command execution',
    enabled: true,
  },
  {
    rule_id: 'RULE-005',
    name: 'Suspicious Process Relationship',
    description: 'Identifies unusual parent-child process relationships, such as Office applications spawning command shells or scripting interpreters.',
    severity: 'CRITICAL',
    mitre_technique: 'T1059',
    mitre_name: 'Command and Scripting Interpreter',
    detection_logic: 'Office app spawning shell',
    enabled: true,
  },
  {
    rule_id: 'RULE-006',
    name: 'Multi-Event Correlation',
    description: 'Correlates multiple triggered detection rules within a 15-minute window to identify coordinated attack campaigns.',
    severity: 'CRITICAL',
    mitre_technique: 'T1078',
    mitre_name: 'Valid Accounts',
    detection_logic: 'Multiple rules triggered in 15min',
    enabled: true,
  },
];

const SEVERITY_STYLES: Record<string, { bg: string; border: string; dot: string; glow: string }> = {
  CRITICAL: {
    bg: 'bg-critical/8',
    border: 'border-critical/20',
    dot: 'bg-critical',
    glow: 'shadow-[0_0_20px_rgba(225,29,72,0.08)]',
  },
  HIGH: {
    bg: 'bg-high/8',
    border: 'border-high/20',
    dot: 'bg-high',
    glow: 'shadow-[0_0_20px_rgba(217,119,6,0.06)]',
  },
  MEDIUM: {
    bg: 'bg-medium/8',
    border: 'border-medium/20',
    dot: 'bg-medium',
    glow: 'shadow-[0_0_20px_rgba(59,130,246,0.06)]',
  },
  LOW: {
    bg: 'bg-low/8',
    border: 'border-low/20',
    dot: 'bg-low',
    glow: 'shadow-[0_0_20px_rgba(100,116,139,0.06)]',
  },
};


const renderHumanReadableLogic = (logicStr: string) => {
  try {
    const cond = JSON.parse(logicStr);

    const LogicRow = ({ label, value }: { label: string; value: React.ReactNode }) => (
      <div>
        <div className="text-[10px] text-muted uppercase tracking-wider mb-1">{label}</div>
        <div className="text-[13px] text-white/90">{value}</div>
      </div>
    );

    if (cond.type === 'exact_match') {
      return (
        <div className="grid grid-cols-2 gap-4">
          <LogicRow label="EVALUATED EVENT" value={cond.event_type} />
          <LogicRow label="OPERATOR" value="Exact Match" />
          <LogicRow label="TARGET FIELD" value={cond.target_field} />
          <LogicRow label="MATCH VALUE" value={<span className="text-cyan-300">"{cond.match_value}"</span>} />
        </div>
      );
    }
    if (cond.type === 'regex') {
      return (
        <div className="grid grid-cols-2 gap-4">
          <LogicRow label="EVALUATED EVENT" value={cond.event_type} />
          <LogicRow label="OPERATOR" value="Regex Match" />
          <LogicRow label="TARGET FIELD" value={cond.target_field} />
          <LogicRow label="PATTERN" value={<span className="text-cyan-300 font-mono text-xs">/{cond.regex_pattern}/</span>} />
        </div>
      );
    }
    if (cond.type === 'threshold') {
      return (
        <div className="grid grid-cols-2 gap-4">
          <LogicRow label="EVALUATED EVENT" value={cond.event_type} />
          <LogicRow label="OPERATOR" value="Threshold Exceeded" />
          <LogicRow label="THRESHOLD" value={<span className="text-cyan-300">{cond.threshold} events</span>} />
          <LogicRow label="TIME WINDOW" value={<span className="text-cyan-300">{cond.window_seconds}s</span>} />
        </div>
      );
    }
    if (cond.type === 'sequence') {
      return (
        <div className="grid grid-cols-2 gap-4">
          <LogicRow label="EVALUATED EVENT" value={cond.event_type} />
          <LogicRow label="FOLLOWED BY" value={cond.sequence_event_type} />
          <LogicRow label="TIME WINDOW" value={<span className="text-cyan-300">{cond.window_seconds}s</span>} />
        </div>
      );
    }
    if (cond.type === 'impossible_travel') {
      return (
        <div className="grid grid-cols-2 gap-4">
          <LogicRow label="EVALUATED EVENT" value={cond.event_type || 'vpn_session'} />
          <LogicRow label="OPERATOR" value="Geographical Anomaly" />
          <LogicRow label="TIME WINDOW" value={<span className="text-cyan-300">{cond.window_seconds || 86400}s</span>} />
        </div>
      );
    }
    if (cond.type === 'business_hours_anomaly') {
      return (
        <div className="grid grid-cols-2 gap-4">
          <LogicRow label="EVALUATED EVENT" value={cond.event_type || 'authentication_success'} />
          <LogicRow label="OPERATOR" value="Outside Business Hours" />
          <LogicRow label="START HOUR" value={<span className="text-cyan-300">{cond.start_hour || 8}:00</span>} />
          <LogicRow label="END HOUR" value={<span className="text-cyan-300">{cond.end_hour || 18}:00</span>} />
        </div>
      );
    }

    return <div className="font-mono text-[13px] text-muted">{logicStr}</div>;
  } catch (e) {
    return <div className="font-mono text-[13px] text-muted">{logicStr}</div>;
  }
};

export default function DetectionRules() {

  const navigate = useNavigate();
  const [rules, setRules] = useState<DetectionRule[]>([]);
  const [testingRule, setTestingRule] = useState<DetectionRule | null>(null);

  const fetchRules = async () => {
    try {
      const res = await apiClient.get('/api/rules');
      const rulesData = res.data;
      
      const mitreIds = rulesData.map((r: any) => r.mitre_technique_id).filter(Boolean);
      let mitreMap: Record<string, any> = {};
      try {
        const { mitreApi } = await import('../services/mitreApi');
        mitreMap = await mitreApi.getTechniquesBatch(mitreIds);
      } catch (e) {
        console.error('Failed to fetch mitre techniques', e);
      }

      const formatted = rulesData.map((r: any) => {
        const tid = r.mitre_technique_id;
        let mName = 'Unknown Technique';
        if (tid && mitreMap[tid]) {
          mName = mitreMap[tid].name;
        }
        return {
          rule_id: r.id,
          name: r.name,
          description: r.description,
          severity: r.severity,
          mitre_technique: tid || 'Custom',
          mitre_name: mName,
          detection_logic: typeof r.conditions === 'string' ? r.conditions : JSON.stringify(r.conditions),
          enabled: r.enabled
        };
      });
      setRules(formatted);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchRules();
  }, []);

  const [alertCounts, setAlertCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [filterSeverity, setFilterSeverity] = useState('');
  const [showBuilder, setShowBuilder] = useState(false);
  const [newRule, setNewRule] = useState<any>({
    name: '',
    description: '',
    severity: 'MEDIUM',
    mitre_technique_id: '',
    conditions: {
      type: 'exact_match',
      event_type: 'network_connection',
      target_field: 'destination_ip',
      match_value: ''
    }
  });

  const handleCreateRule = async () => {
    try {
      await apiClient.post('/api/rules', newRule);
      setShowBuilder(false);
      fetchRules();
    } catch(e) {
      console.error(e);
    }
  };


  const fetchAlertCounts = async () => {
    try {
      setLoading(true);
      const res = await apiClient.get('/api/alerts?limit=500');
      const alerts = res.data;

      const counts: Record<string, number> = {};
      rules.forEach(rule => { counts[rule.rule_id] = 0; });

      alerts.forEach((alert: any) => {
        if (alert.rule_id && counts[alert.rule_id] !== undefined) {
          counts[alert.rule_id] += 1;
        }
      });

      setAlertCounts(counts);
    } catch (error) {
      console.error('Error fetching alerts for rule counts', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAlertCounts();
  }, [rules]);

  useEffect(() => {
    const ws = new WebSocket(`${WS_BASE_URL}/ws`);
    ws.onmessage = (event) => {
      const message = JSON.parse(event.data);
      if (message.type === 'new_alert' || message.type === 'alert_updated') {
        fetchAlertCounts();
      }
    };
    return () => ws.close();
  }, []);

  const sourceRules = rules.length > 0 ? rules : DETECTION_RULES;
  const filteredRules = filterSeverity
    ? sourceRules.filter(r => r.severity === filterSeverity)
    : sourceRules;

  const totalMatches = Object.values(alertCounts).reduce((sum, c) => sum + c, 0);

  return (
    <div className="space-y-8 pb-12 max-w-[1400px] animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <PageHeader 
          overline="DETECTION & TRIAGE // DETECTION LOGIC"
          title="Detection Rules"
          description="Active detection logic powering the SOC alert engine."
        />
        <button
          onClick={() => setShowBuilder(true)}
          className="px-4 py-2 bg-primary/20 text-primary border border-primary/30 rounded flex items-center gap-2 hover:bg-primary/30 transition-colors"
        >
          <Plus size={16} /> New Rule
        </button>
      </div>


      {/* Rule Builder Modal */}
      {showBuilder && createPortal(
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel max-w-2xl w-full p-6 relative max-h-[90vh] overflow-y-auto">
            <button onClick={() => setShowBuilder(false)} className="absolute top-4 right-4 text-muted hover:text-white">
              <X size={20} />
            </button>
            
            <h2 className="text-xl font-medium text-white mb-6">Create Detection Rule</h2>
            
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] text-muted uppercase tracking-wider mb-2">Rule Name</label>
                  <input type="text" value={newRule.name} onChange={e => setNewRule({...newRule, name: e.target.value})} className="w-full bg-black/20 border border-white/10 rounded px-3 py-2 text-sm text-white focus:outline-none focus:border-primary/50" placeholder="e.g. Suspicious Login" />
                </div>
                <div>
                  <label className="block text-[11px] text-muted uppercase tracking-wider mb-2">Severity</label>
                  <select value={newRule.severity} onChange={e => setNewRule({...newRule, severity: e.target.value})} className="w-full bg-black/20 border border-white/10 rounded px-3 py-2 text-sm text-white focus:outline-none focus:border-primary/50">
                    <option value="CRITICAL">CRITICAL</option>
                    <option value="HIGH">HIGH</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="LOW">LOW</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-muted uppercase tracking-wider mb-2">Description</label>
                <textarea value={newRule.description} onChange={e => setNewRule({...newRule, description: e.target.value})} className="w-full bg-black/20 border border-white/10 rounded px-3 py-2 text-sm text-white focus:outline-none focus:border-primary/50" rows={2} />
              </div>

              <div className="p-4 bg-white/5 border border-white/10 rounded space-y-4">
                <h3 className="text-[12px] font-medium text-primary uppercase tracking-wider">Conditions</h3>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] text-muted uppercase tracking-wider mb-1">Rule Type</label>
                    <select value={newRule.conditions.type} onChange={e => setNewRule({...newRule, conditions: {...newRule.conditions, type: e.target.value}})} className="w-full bg-black/40 border border-white/10 rounded px-2 py-1.5 text-xs text-white">
                      <option value="exact_match">Exact Match</option>
                      <option value="regex">Regex</option>
                      <option value="threshold">Threshold (Count)</option>
                      <option value="sequence">Sequence</option>
                      <option value="impossible_travel">Impossible Travel (VPN Anomaly)</option>
                      <option value="business_hours_anomaly">Business Hours Anomaly</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] text-muted uppercase tracking-wider mb-1">Event Type</label>
                    <input type="text" value={newRule.conditions.event_type} onChange={e => setNewRule({...newRule, conditions: {...newRule.conditions, event_type: e.target.value}})} className="w-full bg-black/40 border border-white/10 rounded px-2 py-1.5 text-xs text-white" placeholder="e.g. auth_fail" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] text-muted uppercase tracking-wider mb-1">Target Field</label>
                    <input type="text" value={newRule.conditions.target_field || ''} onChange={e => setNewRule({...newRule, conditions: {...newRule.conditions, target_field: e.target.value}})} className="w-full bg-black/40 border border-white/10 rounded px-2 py-1.5 text-xs text-white" placeholder="e.g. username" />
                  </div>
                  <div>
                    <label className="block text-[10px] text-muted uppercase tracking-wider mb-1">Match Value / Pattern</label>
                    <input type="text" value={newRule.conditions.match_value || newRule.conditions.regex_pattern || ''} onChange={e => {
                        const isRegex = newRule.conditions.type === 'regex';
                        setNewRule({
                            ...newRule, 
                            conditions: {
                                ...newRule.conditions, 
                                [isRegex ? 'regex_pattern' : 'match_value']: e.target.value
                            }
                        })
                    }} className="w-full bg-black/40 border border-white/10 rounded px-2 py-1.5 text-xs text-white" placeholder="Value to match" />
                  </div>
                </div>
                
                {newRule.conditions.type === 'threshold' && (
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] text-muted uppercase tracking-wider mb-1">Threshold Count</label>
                      <input type="number" value={newRule.conditions.threshold || 5} onChange={e => setNewRule({...newRule, conditions: {...newRule.conditions, threshold: parseInt(e.target.value)}})} className="w-full bg-black/40 border border-white/10 rounded px-2 py-1.5 text-xs text-white" />
                    </div>
                    <div>
                      <label className="block text-[10px] text-muted uppercase tracking-wider mb-1">Window (Seconds)</label>
                      <input type="number" value={newRule.conditions.window_seconds || 300} onChange={e => setNewRule({...newRule, conditions: {...newRule.conditions, window_seconds: parseInt(e.target.value)}})} className="w-full bg-black/40 border border-white/10 rounded px-2 py-1.5 text-xs text-white" />
                    </div>
                  </div>
                )}

                {newRule.conditions.type === 'sequence' && (
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] text-muted uppercase tracking-wider mb-1">Followed By Event Type</label>
                      <input type="text" value={newRule.conditions.sequence_event_type || ''} onChange={e => setNewRule({...newRule, conditions: {...newRule.conditions, sequence_event_type: e.target.value}})} className="w-full bg-black/40 border border-white/10 rounded px-2 py-1.5 text-xs text-white" placeholder="e.g. login_success" />
                    </div>
                    <div>
                      <label className="block text-[10px] text-muted uppercase tracking-wider mb-1">Max Window (Seconds)</label>
                      <input type="number" value={newRule.conditions.window_seconds || 300} onChange={e => setNewRule({...newRule, conditions: {...newRule.conditions, window_seconds: parseInt(e.target.value)}})} className="w-full bg-black/40 border border-white/10 rounded px-2 py-1.5 text-xs text-white" />
                    </div>
                  </div>
                )}

                {newRule.conditions.type === 'impossible_travel' && (
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] text-muted uppercase tracking-wider mb-1">Event Type</label>
                      <input type="text" value={newRule.conditions.event_type || 'vpn_session'} onChange={e => setNewRule({...newRule, conditions: {...newRule.conditions, event_type: e.target.value}})} className="w-full bg-black/40 border border-white/10 rounded px-2 py-1.5 text-xs text-white" placeholder="e.g. vpn_session" />
                    </div>
                    <div>
                      <label className="block text-[10px] text-muted uppercase tracking-wider mb-1">Max Window (Seconds)</label>
                      <input type="number" value={newRule.conditions.window_seconds || 86400} onChange={e => setNewRule({...newRule, conditions: {...newRule.conditions, window_seconds: parseInt(e.target.value)}})} className="w-full bg-black/40 border border-white/10 rounded px-2 py-1.5 text-xs text-white" />
                    </div>
                  </div>
                )}

                {newRule.conditions.type === 'business_hours_anomaly' && (
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] text-muted uppercase tracking-wider mb-1">Event Type</label>
                      <input type="text" value={newRule.conditions.event_type || 'authentication_success'} onChange={e => setNewRule({...newRule, conditions: {...newRule.conditions, event_type: e.target.value}})} className="w-full bg-black/40 border border-white/10 rounded px-2 py-1.5 text-xs text-white" placeholder="e.g. authentication_success" />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-[10px] text-muted uppercase tracking-wider mb-1">Start Hour (0-23)</label>
                          <input type="number" min="0" max="23" value={newRule.conditions.start_hour || 8} onChange={e => setNewRule({...newRule, conditions: {...newRule.conditions, start_hour: parseInt(e.target.value)}})} className="w-full bg-black/40 border border-white/10 rounded px-2 py-1.5 text-xs text-white" />
                        </div>
                        <div>
                          <label className="block text-[10px] text-muted uppercase tracking-wider mb-1">End Hour (0-23)</label>
                          <input type="number" min="0" max="23" value={newRule.conditions.end_hour || 18} onChange={e => setNewRule({...newRule, conditions: {...newRule.conditions, end_hour: parseInt(e.target.value)}})} className="w-full bg-black/40 border border-white/10 rounded px-2 py-1.5 text-xs text-white" />
                        </div>
                    </div>
                  </div>
                )}
              </div>


              <div className="p-4 bg-primary/5 border border-primary/20 rounded">
                <h3 className="text-[12px] font-medium text-primary uppercase tracking-wider mb-2 flex items-center gap-2">
                  <Shield size={14} /> Plain English Translation
                </h3>
                <div className="text-[13px] text-white/90 leading-relaxed">
                  {newRule.conditions.type === 'exact_match' && `Triggers when "${newRule.conditions.target_field}" exactly matches "${newRule.conditions.match_value}".`}
                  {newRule.conditions.type === 'regex' && `Triggers when "${newRule.conditions.target_field}" matches the regex pattern "${newRule.conditions.regex_pattern}".`}
                  {newRule.conditions.type === 'threshold' && `Triggers when ${newRule.conditions.threshold} or more "${newRule.conditions.event_type}" events occur within ${newRule.conditions.window_seconds} seconds.`}
                  {newRule.conditions.type === 'sequence' && `Triggers when a sequence of "${newRule.conditions.event_type}" is followed by "${newRule.conditions.sequence_event_type}" within ${newRule.conditions.window_seconds} seconds.`}
                  {newRule.conditions.type === 'impossible_travel' && `Triggers when geographical anomalies are detected for "${newRule.conditions.event_type}" events within ${newRule.conditions.window_seconds || 86400} seconds.`}
                  {newRule.conditions.type === 'business_hours_anomaly' && `Triggers when "${newRule.conditions.event_type || 'authentication_success'}" events occur outside of business hours (${newRule.conditions.start_hour || 8}:00 - ${newRule.conditions.end_hour || 18}:00).`}
                </div>
              </div>

              <div className="flex justify-end gap-3 mt-8">
                <button onClick={() => setShowBuilder(false)} className="px-4 py-2 text-sm text-muted hover:text-white transition-colors">Cancel</button>
                <button onClick={handleCreateRule} className="px-4 py-2 bg-primary text-black font-medium text-sm rounded hover:bg-primary/90 transition-colors">Save Rule</button>
              </div>
            </div>
          </div>
        </div>
      , document.body)}

      {/* Summary Bar */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05 }}
        className="glass-panel p-5 flex items-center justify-between"
      >
        <div className="flex items-center gap-8">
          <div>
            <div className="text-[10px] text-muted uppercase tracking-widest font-medium mb-1">Rules Active</div>
            <div className="text-[22px] font-light text-white">
              {rules.filter(r => r.enabled).length}
              <span className="text-[13px] text-muted ml-1">/ {rules.length}</span>
            </div>
          </div>
          <div className="w-px h-10 bg-white/8" />
          <div>
            <div className="text-[10px] text-muted uppercase tracking-widest font-medium mb-1">Total Matches</div>
            <div className="text-[22px] font-light text-white">
              {loading ? (
                <div className="h-6 w-12 bg-white/5 animate-pulse rounded" />
              ) : (
                totalMatches.toLocaleString()
              )}
            </div>
          </div>
          <div className="w-px h-10 bg-white/8" />
          <div>
            <div className="text-[10px] text-muted uppercase tracking-widest font-medium mb-1">MITRE Techniques</div>
            <div className="text-[22px] font-light text-white">
              {new Set(rules.map(r => r.mitre_technique)).size}
            </div>
          </div>
        </div>

        {/* Severity Filter */}
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-muted uppercase tracking-widest font-medium mr-1">Filter</span>
          {['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].map(sev => (
            <button
              key={sev}
              onClick={() => setFilterSeverity(filterSeverity === sev ? '' : sev)}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-medium uppercase tracking-wider border transition-all ${
                filterSeverity === sev
                  ? sev === 'CRITICAL' ? 'bg-critical/15 text-critical border-critical/30'
                    : sev === 'HIGH' ? 'bg-high/15 text-high border-high/30'
                    : sev === 'MEDIUM' ? 'bg-medium/15 text-medium border-medium/30'
                    : 'bg-low/15 text-low border-low/30'
                  : 'bg-white/3 text-muted border-white/8 hover:bg-white/5 hover:text-white/70'
              }`}
            >
              {sev}
            </button>
          ))}
        </div>
      </motion.div>

      {/* Rule Cards Grid */}
      <div className="grid grid-cols-2 gap-5">
        {filteredRules.map((rule, idx) => {
          const severityStyle = SEVERITY_STYLES[rule.severity];
          const matchCount = alertCounts[rule.rule_id] ?? 0;

          return (
            <motion.div
              key={rule.rule_id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.08 * idx }}
              className={`glass-panel p-7 relative overflow-hidden group ${severityStyle.glow}`}
            >
              {/* Severity accent line */}
              <div className={`absolute top-0 left-0 right-0 h-px ${severityStyle.dot} opacity-40`} />

              {/* Top row */}
              <div className="flex items-start justify-between mb-5">
                <div className="flex items-center gap-3">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${severityStyle.bg} border ${severityStyle.border}`}>
                    <Target size={14} className={`${severityStyle.dot.replace('bg-', 'text-')}`} />
                  </div>
                  <div>
                    <div className="text-[10px] text-muted uppercase tracking-widest font-medium">{rule.rule_id}</div>
                    <div className="text-[15px] text-white font-medium mt-0.5">{rule.name}</div>
                  </div>
                </div>

                {/* Status indicator */}
                <div className="flex items-center gap-1.5">
                  <div className={`w-1.5 h-1.5 rounded-full ${rule.enabled ? 'bg-success' : 'bg-muted/40'}`} />
                  <span className="text-[10px] text-muted uppercase tracking-widest font-medium">
                    {rule.enabled ? 'Enabled' : 'Disabled'}
                  </span>
                </div>
              </div>

              {/* Description */}
              <p className="text-[13px] text-muted leading-relaxed mb-5">
                {rule.description}
              </p>

              {/* Metadata Row */}
              {/* Detection Logic Block */}
              <div className="mb-5 bg-black/40 border border-white/5 rounded-lg p-4">
                <div className="text-[10px] text-muted uppercase tracking-widest font-medium mb-3 flex items-center justify-between">
                  <span>Detection Logic</span>
                  <button 
                    onClick={() => setTestingRule(rule)}
                    className="flex items-center gap-1.5 text-primary hover:text-primary/80 transition-colors"
                  >
                    <Target size={12} />
                    Test Rule
                  </button>
                </div>
                {renderHumanReadableLogic(rule.detection_logic)}
              </div>

              <div className="flex items-center gap-4 mb-5">
                <span className={`text-[10px] px-2.5 py-1 rounded-full border uppercase tracking-widest font-medium ${
                  rule.severity === 'CRITICAL' ? 'bg-critical/10 text-critical border-critical/20'
                  : rule.severity === 'HIGH' ? 'bg-high/10 text-high border-high/20'
                  : rule.severity === 'MEDIUM' ? 'bg-medium/10 text-medium border-medium/20'
                  : 'bg-low/10 text-low border-low/20'
                }`}>
                  {rule.severity}
                </span>
                <div className="flex items-center gap-1.5 text-[11px] text-muted">
                  <Shield size={11} className="text-primary/70" />
                  <span className="font-mono">{rule.mitre_technique}</span>
                  <span className="text-muted/50 mx-0.5">·</span>
                  <span>{rule.mitre_name}</span>
                </div>
              </div>

              {/* Detection Logic */}
              <div className="glass-panel p-3.5 mb-5">
                <div className="text-[10px] text-muted uppercase tracking-widest font-medium mb-1.5">Detection Logic</div>
                <div className="text-[12px] text-white/80 font-mono">{rule.detection_logic}</div>
              </div>

              {/* Match Count Footer */}
              <div className="flex items-center justify-between pt-4 border-t border-white/5">
                <div className="flex items-center gap-2">
                  {loading ? (
                    <div className="h-4 w-20 bg-white/5 animate-pulse rounded" />
                  ) : (
                    <>
                      <AlertTriangle size={12} className={matchCount > 0 ? `${severityStyle.dot.replace('bg-', 'text-')}` : 'text-muted/40'} />
                      <span className={`text-[12px] font-medium ${matchCount > 0 ? 'text-white/90' : 'text-muted'}`}>
                        {matchCount.toLocaleString()}
                      </span>
                      <span className="text-[11px] text-muted">
                        {matchCount === 1 ? 'match' : 'matches'}
                      </span>
                    </>
                  )}
                </div>
                <a
                  href={`/alerts?rule_id=${encodeURIComponent(rule.rule_id)}`}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(`/alerts?rule_id=${encodeURIComponent(rule.rule_id)}`);
                  }}
                  className="text-[10px] text-primary/70 hover:text-primary flex items-center gap-1 transition-colors uppercase tracking-wider font-medium"
                >
                  View Alerts <ExternalLink size={10} />
                </a>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* MITRE ATT&CK Reference */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
        className="glass-panel p-7"
      >
        <div className="flex items-center gap-3 mb-5">
          <Shield size={16} className="text-primary" />
          <h3 className="text-[15px] font-medium text-white tracking-wide">MITRE ATT&CK Coverage</h3>
        </div>
        <div className="grid grid-cols-4 gap-4">
          {Array.from(new Set(rules.map(r => r.mitre_technique))).map(technique => {
            const techniqueRules = rules.filter(r => r.mitre_technique === technique);
            const totalCount = techniqueRules.reduce((sum, r) => sum + (alertCounts[r.rule_id] ?? 0), 0);
            return (
              <div key={technique} className="glass-panel p-4">
                <div className="text-[10px] text-muted uppercase tracking-widest font-medium mb-2">
                  {technique}
                </div>
                <div className="text-[13px] text-white font-medium mb-1">
                  {techniqueRules[0].mitre_name}
                </div>
                <div className="text-[11px] text-muted">
                  {techniqueRules.length} rule{techniqueRules.length > 1 ? 's' : ''} · {totalCount} match{totalCount !== 1 ? 'es' : ''}
                </div>
              </div>
            );
          })}
        </div>
      </motion.div>
      {testingRule && (
        <TestRuleModal rule={testingRule} onClose={() => setTestingRule(null)} />
      )}
    </div>
  );
}
