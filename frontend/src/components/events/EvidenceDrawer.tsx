/* eslint-disable */
import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { X, FolderPlus, Copy, Check } from 'lucide-react';

interface EvidenceDrawerProps {
  event: any;
  isOpen: boolean;
  onClose: () => void;
  onAddToCase?: (event: any) => void;
}

export const EvidenceDrawer: React.FC<EvidenceDrawerProps> = ({
  event,
  isOpen,
  onClose,
  onAddToCase,
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'raw'>('overview');
  const [copied, setCopied] = useState(false);
  const [mitreData, setMitreData] = useState<any>(null);
  const [mitreLoading, setMitreLoading] = useState(false);

  React.useEffect(() => {
    let mounted = true;
    if (isOpen && event && event.mitre_technique) {
      setMitreLoading(true);
      import('../../services/mitreApi').then(({ mitreApi }) => {
        mitreApi.getTechnique(event.mitre_technique).then(tech => {
          if (mounted) {
            setMitreData(tech);
            setMitreLoading(false);
          }
        });
      });
    } else {
      setMitreData(null);
    }
    return () => { mounted = false; };
  }, [isOpen, event]);

  if (!isOpen || !event) return null;

  const handleCopyRaw = () => {
    navigator.clipboard.writeText(JSON.stringify(event.raw_data || event, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const getRawField = (canonicalKey: string, value: any) => {
    if (!event.raw_data || typeof event.raw_data !== 'object') return null;
    
    // Hardcoded common mappings for Windows/Sysmon logs
    const commonMappings: Record<string, string> = {
      'event_id': 'EventID',
      'process': 'Image',
      'process_id': 'ProcessId',
      'command_line': 'CommandLine',
      'parent_process': 'ParentImage',
      'parent_process_id': 'ParentProcessId',
      'username': 'User / SubjectUserName',
      'target_user': 'TargetUserName',
      'destination_ip': 'DestinationIp',
      'destination_port': 'DestinationPort',
      'source_ip': 'SourceIp',
      'protocol': 'Protocol',
      'hostname': 'Computer',
      'file_path': 'TargetFilename',
      'file_name': 'OriginalFileName',
      'hash': 'Hashes',
      'file_hash': 'Hashes'
    };
    
    if (commonMappings[canonicalKey]) return commonMappings[canonicalKey];
    
    // Otherwise try to find a key in raw_data with the same value
    const foundKey = Object.keys(event.raw_data).find(k => event.raw_data[k] === value);
    if (foundKey) return foundKey;
    
    return null;
  };

  const hasValidValue = (val: any) => val && val !== "-" && val !== "Unknown";

  const FieldRow = ({ label, canonicalKey, value, valueClass = "text-slate-200 font-medium" }: { label: string, canonicalKey: string, value: any, valueClass?: string }) => {
    if (!hasValidValue(value)) return null;
    const rawField = getRawField(canonicalKey, value);
    return (
      <div className="flex justify-between py-2 border-b border-white/[0.04] items-start">
        <div className="flex flex-col gap-0.5">
            <span className="text-slate-400">{label}</span>
            {rawField && (
                <span className="text-[9.5px] text-cyan-500/70 font-mono flex items-center gap-1 mt-0.5">
                    {rawField} <span className="text-[8px] opacity-60">→</span> {canonicalKey}
                </span>
            )}
        </div>
        <span className={`${valueClass} text-right max-w-[60%] break-words mt-0.5`}>{value}</span>
      </div>
    );
  };

  const drawerContent = (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 md:p-8">
      {/* 1. Transparent Backdrop - Allows background to be visible while capturing clicks */}
      <div 
        className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-300 cursor-pointer"
        onClick={onClose}
      />

      {/* 2. MODAL CONTAINER: Premium liquid glass panel centered on screen */}
      <aside 
        className="relative z-10 w-[700px] max-w-[95vw] max-h-[90vh] rounded-2xl bg-[#070A10]/95 backdrop-blur-3xl border border-white/10 border-t-2 border-t-cyan-400 shadow-[0_30px_80px_rgba(0,0,0,0.9)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Dedicated Non-Colliding Header Bar */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-white/[0.08] bg-black/40">
          <div className="flex items-center gap-3">
            <span className="text-sm font-mono font-bold tracking-wider text-white uppercase">
              EVENT INSPECTOR
            </span>
            <span className="px-2 py-0.5 rounded text-[11px] font-mono border border-cyan-500/40 bg-cyan-500/20 text-cyan-300">
              {event.event_type || event.type || "system_event"}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.15] text-slate-300 hover:text-white transition-all cursor-pointer"
            aria-label="Close Inspector"
          >
            <X className="w-5 h-5 text-white"/>
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="flex gap-6 px-6 pt-3 border-b border-white/[0.06] bg-[#090d15]">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`pb-3 text-xs font-mono font-medium tracking-wider transition-all cursor-pointer ${
              activeTab === 'overview'
                ? 'text-white border-b-2 border-cyan-400 font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            NORMALIZED OVERVIEW
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('raw')}
            className={`pb-3 text-xs font-mono font-medium tracking-wider transition-all cursor-pointer ${
              activeTab === 'raw'
                ? 'text-white border-b-2 border-cyan-400 font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            RAW JSON PAYLOAD
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-[#07090e]">
          {activeTab === 'overview' ? (
            <div className="space-y-4 pb-4">
              {/* EVENT METADATA */}
              <div className="rounded-xl border border-white/[0.08] bg-[#0e121b] p-5 space-y-3">
                <span className="text-[10px] font-mono tracking-widest text-slate-400 uppercase font-semibold">
                  EVENT METADATA
                </span>
                <div className="space-y-2 text-xs font-mono">
                  {event.timestamp && <FieldRow label="Timestamp" canonicalKey="timestamp" value={event.timestamp} />}
                  {event.event_id && <FieldRow label="Event ID" canonicalKey="event_id" value={event.event_id} />}
                  {event.event_type && <FieldRow label="Event Type" canonicalKey="event_type" value={event.event_type} valueClass="text-cyan-300 font-medium" />}
                  {event.action && <FieldRow label="Action" canonicalKey="action" value={event.action} />}
                </div>
              </div>

              {/* IDENTITY / AUTHENTICATION */}
              {(hasValidValue(event.username) || hasValidValue(event.target_user) || hasValidValue(event.source_user)) && (
                <div className="rounded-xl border border-white/[0.08] bg-[#0e121b] p-5 space-y-3">
                  <span className="text-[10px] font-mono tracking-widest text-slate-400 uppercase font-semibold">
                    IDENTITY / AUTHENTICATION
                  </span>
                  <div className="space-y-2 text-xs font-mono">
                    <FieldRow label="Username" canonicalKey="username" value={event.username} valueClass="text-sky-300 font-medium" />
                    <FieldRow label="Target User" canonicalKey="target_user" value={event.target_user} valueClass="text-sky-300 font-medium" />
                    <FieldRow label="Source User" canonicalKey="source_user" value={event.source_user} valueClass="text-sky-300 font-medium" />
                  </div>
                </div>
              )}

              {/* HOST */}
              {(hasValidValue(event.hostname) || hasValidValue(event.target_host) || hasValidValue(event.source_host) || hasValidValue(event.asset) || hasValidValue(event.domain)) && (
                <div className="rounded-xl border border-white/[0.08] bg-[#0e121b] p-5 space-y-3">
                  <span className="text-[10px] font-mono tracking-widest text-slate-400 uppercase font-semibold">
                    HOST
                  </span>
                  <div className="space-y-2 text-xs font-mono">
                    <FieldRow label="Hostname" canonicalKey="hostname" value={event.hostname} />
                    <FieldRow label="Target Host" canonicalKey="target_host" value={event.target_host} />
                    <FieldRow label="Source Host" canonicalKey="source_host" value={event.source_host} />
                    <FieldRow label="Asset" canonicalKey="asset" value={event.asset} />
                    <FieldRow label="Domain" canonicalKey="domain" value={event.domain} />
                  </div>
                </div>
              )}

              {/* PROCESS */}
              {(hasValidValue(event.process) || hasValidValue(event.parent_process) || hasValidValue(event.command_line) || hasValidValue(event.process_id) || hasValidValue(event.parent_process_id) || hasValidValue(event.process_name) || hasValidValue(event.process_binary) || hasValidValue(event.executable)) && (
                <div className="rounded-xl border border-white/[0.08] bg-[#0e121b] p-5 space-y-3">
                  <span className="text-[10px] font-mono tracking-widest text-slate-400 uppercase font-semibold">
                    PROCESS
                  </span>
                  <div className="space-y-2 text-xs font-mono">
                    <FieldRow label="Parent Process" canonicalKey="parent_process" value={event.parent_process} />
                    <FieldRow label="Parent Process ID" canonicalKey="parent_process_id" value={event.parent_process_id} />
                    <FieldRow label="Process" canonicalKey="process" value={event.process} valueClass="text-emerald-300 font-medium break-all" />
                    <FieldRow label="Process Name" canonicalKey="process_name" value={event.process_name} valueClass="text-emerald-300 font-medium break-all" />
                    <FieldRow label="Process Binary" canonicalKey="process_binary" value={event.process_binary} valueClass="text-emerald-300 font-medium break-all" />
                    <FieldRow label="Executable" canonicalKey="executable" value={event.executable} valueClass="text-emerald-300 font-medium break-all" />
                    <FieldRow label="Process ID" canonicalKey="process_id" value={event.process_id} />
                    {hasValidValue(event.command_line) && (
                      <div className="flex flex-col gap-1.5 pt-2 border-b border-white/[0.04] pb-3 group">
                        <div className="flex flex-col gap-0.5">
                          <span className="text-slate-400">Command Line</span>
                          {getRawField('command_line', event.command_line) && (
                              <span className="text-[9px] text-slate-500/80 font-mono hidden group-hover:block transition-all">
                                  raw: {getRawField('command_line', event.command_line)}
                              </span>
                          )}
                        </div>
                        <div className="p-3 rounded-lg bg-black/60 border border-white/[0.06] text-[11px] text-slate-300 break-all select-all font-mono leading-relaxed mt-1">
                          {event.command_line}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* NETWORK */}
              {(hasValidValue(event.source_ip) || hasValidValue(event.destination_ip) || hasValidValue(event.source_port) || hasValidValue(event.destination_port) || hasValidValue(event.protocol) || hasValidValue(event.direction) || hasValidValue(event.url)) && (
                <div className="rounded-xl border border-white/[0.08] bg-[#0e121b] p-5 space-y-3">
                  <span className="text-[10px] font-mono tracking-widest text-slate-400 uppercase font-semibold">
                    NETWORK
                  </span>
                  <div className="space-y-2 text-xs font-mono">
                    <FieldRow label="Protocol" canonicalKey="protocol" value={event.protocol} />
                    <FieldRow label="Direction" canonicalKey="direction" value={event.direction} />
                    <FieldRow label="Source IP" canonicalKey="source_ip" value={event.source_ip} valueClass="text-amber-300" />
                    <FieldRow label="Source Port" canonicalKey="source_port" value={event.source_port} />
                    <FieldRow label="Destination IP" canonicalKey="destination_ip" value={event.destination_ip} />
                    <FieldRow label="Destination Port" canonicalKey="destination_port" value={event.destination_port} />
                    <FieldRow label="URL" canonicalKey="url" value={event.url} />
                  </div>
                </div>
              )}

              {/* FILE */}
              {(hasValidValue(event.file_name) || hasValidValue(event.file_path) || hasValidValue(event.file_hash) || hasValidValue(event.hash) || hasValidValue(event.file_action)) && (
                <div className="rounded-xl border border-white/[0.08] bg-[#0e121b] p-5 space-y-3">
                  <span className="text-[10px] font-mono tracking-widest text-slate-400 uppercase font-semibold">
                    FILE
                  </span>
                  <div className="space-y-2 text-xs font-mono">
                    <FieldRow label="File Name" canonicalKey="file_name" value={event.file_name} />
                    <FieldRow label="File Path" canonicalKey="file_path" value={event.file_path} />
                    <FieldRow label="File Hash" canonicalKey="file_hash" value={event.file_hash || event.hash} />
                    <FieldRow label="File Action" canonicalKey="file_action" value={event.file_action} />
                  </div>
                </div>
              )}

              {/* SECURITY / DETECTION */}
              {(hasValidValue(event.severity) || hasValidValue(event.rule_id) || hasValidValue(event.mitre_technique) || hasValidValue(event.status) || hasValidValue(event.source)) && (
                <div className="rounded-xl border border-white/[0.08] bg-[#0e121b] p-5 space-y-3">
                  <span className="text-[10px] font-mono tracking-widest text-slate-400 uppercase font-semibold">
                    SECURITY / DETECTION
                  </span>
                  <div className="space-y-2 text-xs font-mono">
                    <FieldRow label="Source / Collector" canonicalKey="source" value={event.source} valueClass="text-cyan-300 font-medium" />
                    <FieldRow label="Severity" canonicalKey="severity" value={event.severity} />
                    <FieldRow label="Rule ID" canonicalKey="rule_id" value={event.rule_id} />
                    {event.mitre_technique && (
                      <div className="flex justify-between py-2 border-b border-white/[0.04] items-start">
                        <div className="flex flex-col gap-0.5">
                          <span className="text-slate-400">MITRE Technique</span>
                        </div>
                        <div className="text-right max-w-[60%] flex flex-col items-end gap-1">
                          <span className="font-mono text-cyan-400">{event.mitre_technique}</span>
                          {mitreLoading ? (
                            <span className="text-[10px] text-muted animate-pulse">Loading ATT&CK metadata...</span>
                          ) : mitreData ? (
                            <>
                              <span className="text-[11px] text-slate-200">{mitreData.name}</span>
                              {mitreData.tactics && mitreData.tactics.length > 0 && (
                                <span className="text-[9px] text-slate-400 uppercase tracking-widest">{mitreData.tactics[0]}</span>
                              )}
                            </>
                          ) : (
                            <span className="text-[10px] text-muted italic">NOT AVAILABLE IN MITRE DATA</span>
                          )}
                        </div>
                      </div>
                    )}
                    <FieldRow label="Status" canonicalKey="status" value={event.status} />
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-white/[0.08] bg-black/80 p-4 relative">
              <button
                type="button"
                onClick={handleCopyRaw}
                className="absolute top-3 right-3 p-1.5 rounded-md bg-white/[0.08] hover:bg-white/[0.15] text-slate-300 hover:text-white transition-colors cursor-pointer flex items-center gap-1.5 text-[11px] font-mono"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400"/> : <Copy className="w-3.5 h-3.5"/>}
                {copied ? "Copied" : "Copy"}
              </button>
              <pre className="text-xs font-mono text-emerald-400 overflow-x-auto whitespace-pre-wrap break-all pt-6">
                {JSON.stringify(event.raw_data || event, null, 2)}
              </pre>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-white/[0.08] bg-[#0c1018]">
          <button
            type="button"
            onClick={() => onAddToCase ? onAddToCase(event) : alert(`Event ${event.id} added to case`)}
            className="w-full py-3 rounded-xl bg-primary hover:bg-primary/80 font-mono text-xs font-semibold text-white tracking-wide transition-all shadow-[0_0_20px_rgba(37,99,235,0.4)] flex items-center justify-center gap-2 cursor-pointer"
          >
            <FolderPlus className="w-4 h-4"/> Add to Case Evidence
          </button>
        </div>
      </aside>
    </div>
  );

  return createPortal(drawerContent, document.body);
};
