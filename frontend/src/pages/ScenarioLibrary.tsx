import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { 
  Play, Target, CheckCircle2, ChevronRight
} from 'lucide-react';
import apiClient from '../config/api';
import { PageHeader } from '../components/common/PageHeader';
import { useTimeRange } from '../contexts/TimeRangeContext';

interface Scenario {
  id: string;
  name: string;
  category: string;
  difficulty: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
  eventCount: number;
  description: string;
  mission: string;
  objectives: string[];
}

const SCENARIOS: Scenario[] = [
  {
    id: "1",
    name: "Brute Force Authentication",
    category: "Identity",
    difficulty: "BEGINNER",
    eventCount: 6,
    description: "Multiple failed authentication attempts followed by a successful login.",
    mission: "Investigate suspicious authentication activity affecting a privileged account.",
    objectives: [
      "Identify the initial anomaly in the authentication logs.",
      "Determine whether the authentication sequence is suspicious.",
      "Investigate the source IP.",
      "Document your conclusion and close the case."
    ]
  },
  {
    id: "2",
    name: "Suspicious PowerShell",
    category: "Execution",
    difficulty: "BEGINNER",
    eventCount: 1,
    description: "Execution of PowerShell with suspicious flags and an encoded command.",
    mission: "Investigate an alert for encoded PowerShell execution.",
    objectives: [
      "Review the raw command line arguments.",
      "Identify the suspicious flags used to bypass policies.",
      "Extract the base64 payload if present.",
      "Determine the intent of the execution."
    ]
  },
  {
    id: "3",
    name: "Impossible Travel",
    category: "Identity",
    difficulty: "INTERMEDIATE",
    eventCount: 2,
    description: "Authentication activity from geographically inconsistent locations within a short time frame.",
    mission: "Investigate a potential compromised identity accessing the VPN.",
    objectives: [
      "Identify the locations involved in the logins.",
      "Calculate the time difference between the logins.",
      "Determine if the travel is physically possible.",
      "Block the compromised identity if confirmed malicious."
    ]
  },
  {
    id: "4",
    name: "Suspicious Process Execution",
    category: "Execution",
    difficulty: "INTERMEDIATE",
    eventCount: 3,
    description: "Unusual process and command-line activity originating from a web server.",
    mission: "Investigate potential post-exploitation discovery commands.",
    objectives: [
      "Trace the parent/child process relationship.",
      "Identify the initial compromised service.",
      "Document the discovery commands executed by the attacker.",
      "Contain the affected web server."
    ]
  },
  {
    id: "5",
    name: "Malicious File / IOC Investigation",
    category: "Malware",
    difficulty: "INTERMEDIATE",
    eventCount: 3,
    description: "A suspicious executable is downloaded, executed, and establishes external communications.",
    mission: "Investigate an unknown binary executing on a workstation.",
    objectives: [
      "Identify the file path and execution parameters.",
      "Pivot to network telemetry to find external C2 connections.",
      "Extract IOCs (IPs, hashes) for Threat Intelligence.",
      "Create a case and document the full attack chain."
    ]
  },
  {
    id: "6",
    name: "Multi-Stage Attack",
    category: "Advanced Persistent Threat",
    difficulty: "ADVANCED",
    eventCount: 5,
    description: "A coordinated attack involving authentication anomalies, malicious payloads, and C2 traffic.",
    mission: "Reconstruct a multi-stage intrusion on a Domain Controller.",
    objectives: [
      "Investigate the initial authentication vector.",
      "Analyze the subsequent PowerShell payload execution.",
      "Trace the dropped DLL file.",
      "Correlate network connections to the dropped payload.",
      "Produce a formal incident report detailing the full attack timeline."
    ]
  }
];

export default function ScenarioLibrary() {
  const [selectedScenario, setSelectedScenario] = useState<Scenario | null>(null);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [injectedCount, setInjectedCount] = useState<number | null>(null);
  const { setTimePreset } = useTimeRange();
  const navigate = useNavigate();

  const handleStartScenario = async (id: string) => {
    setLoading(true);
    setSuccess(false);
    setInjectedCount(null);
    try {
      const res = await apiClient.post('/api/scenarios/inject', { scenario: id });
      const count = res.data.stats?.total_records || 0;
      setInjectedCount(count);
      setSuccess(true);
      setTimePreset('all'); // Clear filters to show injected past events
      setTimeout(() => {
        setSuccess(false);
        setInjectedCount(null);
        setSelectedScenario(null);
        navigate('/events');
      }, 2000);
    } catch (err) {
      console.error('Failed to start scenario', err);
    } finally {
      setLoading(false);
    }
  };

  const getDifficultyColor = (diff: string) => {
    switch(diff) {
      case 'BEGINNER': return 'text-emerald-400 border-emerald-400/30 bg-emerald-400/10';
      case 'INTERMEDIATE': return 'text-amber-400 border-amber-400/30 bg-amber-400/10';
      case 'ADVANCED': return 'text-rose-400 border-rose-400/30 bg-rose-400/10';
      default: return 'text-slate-400 border-slate-400/30 bg-slate-400/10';
    }
  };

  return (
    <div className="flex flex-col h-full space-y-6">
      <PageHeader 
        overline="INGESTION & TELEMETRY // SCENARIO LIBRARY"
        title="SOC Training Scenario Library"
        description="Select a realistic security incident to investigate through the VEYLANCE workflow."
      />

      {!selectedScenario ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-5">
          {SCENARIOS.map((s) => (
            <motion.div
              key={s.id}
              whileHover={{ y: -4 }}
              onClick={() => setSelectedScenario(s)}
              className="glass-panel liquid-glass-glow p-6 cursor-pointer border border-white/5 hover:border-primary/40 transition-all flex flex-col h-full bg-[#0e121b]"
            >
              <div className="flex items-start justify-between mb-4">
                <div className={`px-2 py-0.5 rounded text-[10px] uppercase font-bold tracking-widest border font-mono ${getDifficultyColor(s.difficulty)}`}>
                  {s.difficulty}
                </div>
                <div className="text-[11px] font-mono text-slate-400 bg-black/60 border border-white/5 px-2 py-1 rounded tracking-widest">
                  {s.eventCount} EVENTS
                </div>
              </div>
              
              <h3 className="text-[17px] font-medium text-white mb-2 font-sans tracking-wide">{s.name}</h3>
              <p className="text-[13px] text-slate-400 mb-5 line-clamp-2 flex-grow leading-relaxed font-sans">{s.description}</p>
              
              <div className="flex items-center text-[11px] tracking-widest text-primary font-mono font-medium mt-auto group-hover:text-cyan-400 transition-colors">
                VIEW DETAILS <ChevronRight className="w-3.5 h-3.5 ml-1" />
              </div>
            </motion.div>
          ))}
        </div>
      ) : (
        <motion.div 
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          className="glass-panel p-8 max-w-4xl mx-auto w-full relative border-t-2 border-t-cyan-400 bg-[#070A10]"
        >
          <button 
            onClick={() => setSelectedScenario(null)}
            className="absolute top-8 right-8 text-[11px] font-mono tracking-widest text-slate-400 hover:text-white transition-colors uppercase"
          >
            ← BACK TO LIBRARY
          </button>
          
          <div className="flex items-center space-x-3 mb-6">
            <div className={`px-3 py-1.5 rounded text-[10px] font-mono uppercase font-bold tracking-widest border ${getDifficultyColor(selectedScenario.difficulty)}`}>
              {selectedScenario.difficulty}
            </div>
            <div className="px-3 py-1.5 rounded text-[10px] font-mono uppercase font-bold tracking-widest border border-slate-700 bg-slate-800/50 text-slate-300">
              {selectedScenario.category}
            </div>
          </div>

          <h2 className="text-3xl font-light text-white mb-3 font-sans tracking-wide">{selectedScenario.name}</h2>
          <p className="text-slate-400 mb-8 max-w-2xl text-[14px] leading-relaxed font-sans">{selectedScenario.description}</p>

          <div className="bg-black/40 rounded-xl p-6 border border-white/5 mb-8 shadow-inner">
            <h3 className="text-[11px] font-mono font-bold text-slate-300 tracking-widest mb-3 flex items-center uppercase">
              <Target className="w-4 h-4 mr-2 text-primary" /> MISSION
            </h3>
            <p className="text-slate-200 text-[15px] leading-relaxed font-sans font-medium">{selectedScenario.mission}</p>
          </div>

          <div className="mb-10 p-2">
            <h3 className="text-[11px] font-mono font-bold text-slate-300 tracking-widest mb-5 flex items-center uppercase">
              <CheckCircle2 className="w-4 h-4 mr-2 text-emerald-400" /> LEARNING OBJECTIVES
            </h3>
            <ul className="space-y-4">
              {selectedScenario.objectives.map((obj, idx) => (
                <li key={idx} className="flex items-start">
                  <span className="text-primary mr-4 mt-0.5 text-[11px] font-mono tracking-widest font-bold">{(idx + 1).toString().padStart(2, '0')}</span>
                  <span className="text-slate-300 text-[14px] leading-relaxed font-sans">{obj}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="border-t border-white/10 pt-6 sm:pt-8 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
            <div className="text-[11px] text-slate-500 font-mono tracking-wide text-center sm:text-left">
              Scenario data is synthesized and deterministic. No real data is used.
            </div>
            <button
              onClick={() => handleStartScenario(selectedScenario.id)}
              disabled={loading || success}
              className={`px-8 py-3 font-mono font-bold tracking-widest rounded-xl transition-all flex items-center justify-center shadow-[0_0_20px_rgba(37,99,235,0.4)] ${success ? 'bg-success text-white' : 'bg-primary text-white hover:bg-primary/90 hover:shadow-[0_0_30px_rgba(37,99,235,0.6)]'}`}
            >
              {loading ? (
                <>INJECTING TELEMETRY...</>
              ) : success ? (
                <div className="flex flex-col items-center leading-tight">
                  <span>SCENARIO STARTED</span>
                  <span className="text-[9px] font-bold opacity-80">{injectedCount} EVENTS INJECTED</span>
                </div>
              ) : (
                <><Play className="w-4 h-4 mr-2 fill-white" /> START SCENARIO</>
              )}
            </button>
          </div>
        </motion.div>
      )}
    </div>
  );
}
