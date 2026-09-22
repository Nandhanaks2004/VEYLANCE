import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Crosshair, Shield, AlertTriangle, Target, ExternalLink } from 'lucide-react';
import axios from 'axios';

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

export default function DetectionRules() {
  const [alertCounts, setAlertCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [filterSeverity, setFilterSeverity] = useState('');

  const fetchAlertCounts = async () => {
    try {
      setLoading(true);
      const res = await axios.get('http://localhost:8001/api/alerts?limit=500');
      const alerts = res.data;

      const counts: Record<string, number> = {};
      DETECTION_RULES.forEach(rule => { counts[rule.rule_id] = 0; });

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
  }, []);

  useEffect(() => {
    const ws = new WebSocket('ws://localhost:8001/ws');
    ws.onmessage = (event) => {
      const message = JSON.parse(event.data);
      if (message.type === 'new_alert' || message.type === 'alert_updated') {
        fetchAlertCounts();
      }
    };
    return () => ws.close();
  }, []);

  const filteredRules = filterSeverity
    ? DETECTION_RULES.filter(r => r.severity === filterSeverity)
    : DETECTION_RULES;

  const totalMatches = Object.values(alertCounts).reduce((sum, c) => sum + c, 0);

  return (
    <div className="space-y-8 pb-12 max-w-[1400px] animate-in fade-in duration-500">
      {/* Header */}
      <header className="mb-10">
        <div className="flex items-center gap-4 mb-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center">
            <Crosshair size={18} className="text-primary" />
          </div>
          <div>
            <h1 className="text-[28px] font-light tracking-tight text-white">Detection Rules</h1>
            <p className="text-[13px] text-muted font-light">
              Active detection logic powering the SOC alert engine
            </p>
          </div>
        </div>
      </header>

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
              {DETECTION_RULES.filter(r => r.enabled).length}
              <span className="text-[13px] text-muted ml-1">/ {DETECTION_RULES.length}</span>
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
              {new Set(DETECTION_RULES.map(r => r.mitre_technique)).size}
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
                  href={`http://localhost:8001/api/alerts?rule_id=${rule.rule_id}`}
                  target="_blank"
                  rel="noopener noreferrer"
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
          {Array.from(new Set(DETECTION_RULES.map(r => r.mitre_technique))).map(technique => {
            const rules = DETECTION_RULES.filter(r => r.mitre_technique === technique);
            const totalCount = rules.reduce((sum, r) => sum + (alertCounts[r.rule_id] ?? 0), 0);
            return (
              <div key={technique} className="glass-panel p-4">
                <div className="text-[10px] text-muted uppercase tracking-widest font-medium mb-2">
                  {technique}
                </div>
                <div className="text-[13px] text-white font-medium mb-1">
                  {rules[0].mitre_name}
                </div>
                <div className="text-[11px] text-muted">
                  {rules.length} rule{rules.length > 1 ? 's' : ''} · {totalCount} match{totalCount !== 1 ? 'es' : ''}
                </div>
              </div>
            );
          })}
        </div>
      </motion.div>
    </div>
  );
}
