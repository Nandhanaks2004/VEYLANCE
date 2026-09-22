import { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Grid2x2, Activity, Diamond, Briefcase, Search, Network, 
  Hexagon, User, Server, AlignEndVertical, FileText, Crosshair, Settings, ChevronDown, Layers
} from 'lucide-react';
import { TimeRangeProvider } from './contexts/TimeRangeContext';
import { TimeRangeSelector } from './components/common/TimeRangeSelector';
import Dashboard from './pages/Dashboard';
import Alerts from './pages/Alerts';
import AlertDetail from './pages/AlertDetail';
import Cases from './pages/Cases';
import CaseInvestigation from './pages/CaseInvestigation';
import CaseReport from './pages/CaseReport';
import LiveEvents from './pages/LiveEvents';
import DataSources from './pages/DataSources';
import IOCs from './pages/IOCs';
import IOCDetail from './pages/IOCDetail';
import Users from './pages/Users';
import UserDetail from './pages/UserDetail';
import Endpoints from './pages/Endpoints';
import EndpointDetail from './pages/EndpointDetail';
import Timeline from './pages/Timeline';
import ThreatIntelligence from './pages/ThreatIntelligence';
import DetectionRules from './pages/DetectionRules';
import DeepInvestigations from './pages/DeepInvestigations';
import GlobalAttackChain from './pages/GlobalAttackChain';
import Reports from './pages/Reports';
import SystemHealth from './pages/SystemHealth';
import { VolumetricLogo } from './components/common/VolumetricLogo';

function Sidebar() {
  const location = useLocation();
  
  const menuSections = [
    {
      title: 'MONITORING & POSTURE',
      items: [
        { icon: Grid2x2, label: 'Overview', path: '/' },
      ]
    },
    {
      title: 'INGESTION & TELEMETRY',
      items: [
        { icon: Layers, label: 'Telemetry Ingestion', path: '/ingestion' },
        { icon: Activity, label: 'Live Events Stream', path: '/events' },
      ]
    },
    {
      title: 'DETECTION & TRIAGE',
      items: [
        { icon: Diamond, label: 'Alert Triage', path: '/alerts' },
        { icon: Crosshair, label: 'Detection Logic', path: '/rules' },
      ]
    },
    {
      title: 'INVESTIGATION & FORENSICS',
      items: [
        { icon: Briefcase, label: 'Incident Cases', path: '/cases' },
        { icon: Search, label: 'Deep Investigations', path: '/investigations' },
        { icon: AlignEndVertical, label: 'Forensic Timeline', path: '/timeline' },
        { icon: Network, label: 'Attack Reconstruction', path: '/attack-chain' },
      ]
    },
    {
      title: 'INTELLIGENCE & ENTITIES',
      items: [
        { icon: Hexagon, label: 'Threat Intelligence', path: '/ti' },
        { icon: Network, label: 'IOC Warehouse', path: '/iocs' },
        { icon: User, label: 'Identity Profiling', path: '/users' },
        { icon: Server, label: 'Host Profiling', path: '/endpoints' },
      ]
    },
    {
      title: 'CLOSURE & AUDIT',
      items: [
        { icon: FileText, label: 'Incident Reports', path: '/reports' },
        { icon: Settings, label: 'System Platform Health', path: '/settings' },
      ]
    }
  ];

  return (
    <div className="w-[260px] h-screen border-r border-border bg-background/50 flex flex-col shrink-0 z-20 print:hidden">
      
      {/* Logo */}
      <div className="px-8 h-[90px] flex items-center gap-4">
        <VolumetricLogo />
        <div className="flex flex-col">
          <span className="font-extrabold tracking-[0.2em] text-[16px] text-white uppercase font-sans">VEYLANCE</span>
          <span className="text-[9px] font-mono font-medium text-slate-400 tracking-[0.25em] uppercase mt-0.5">FROM SIGNAL TO EVIDENCE</span>
        </div>
      </div>
      
      {/* Nav */}
      <div className="flex-1 overflow-y-auto custom-scrollbar py-4 px-4 space-y-6">
        {menuSections.map((section, sIdx) => (
          <div key={sIdx}>
            <div className="text-[10px] text-muted/60 font-semibold uppercase tracking-widest px-4 mb-2">
              {section.title}
            </div>
            <div className="space-y-1">
              {section.items.map((item, idx) => {
                const isActive = location.pathname === item.path || (item.path !== '/' && location.pathname.startsWith(item.path));
                return (
                  <Link
                    key={idx}
                    to={item.path}
                    className={`flex items-center gap-4 px-4 py-2.5 rounded-lg text-[13px] transition-all duration-200 group relative ${
                      isActive ? 'text-white bg-primary/10' : 'text-muted hover:text-white hover:bg-white/[0.02]'
                    }`}
                  >
                    {isActive && (
                      <div className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-[18px] bg-primary rounded-r-full" />
                    )}
                    <item.icon size={16} strokeWidth={1.5} className={`transition-colors duration-300 ${isActive ? 'text-indigo-400 drop-shadow-[0_0_8px_rgba(129,140,248,0.5)]' : 'text-slate-400 group-hover:text-slate-200'}`} />
                    <span className={isActive ? 'font-medium' : 'font-normal'}>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Topbar() {
  const [time, setTime] = useState(new Date());
  const [wsStatus, setWsStatus] = useState<'connecting' | 'connected' | 'disconnected'>('connecting');
  
  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let ws: WebSocket;
    const connectWs = () => {
      ws = new WebSocket('ws://localhost:8001/ws');
      ws.onopen = () => setWsStatus('connected');
      ws.onclose = () => {
        setWsStatus('disconnected');
        setTimeout(connectWs, 5000);
      };
      ws.onerror = () => setWsStatus('disconnected');
    };
    connectWs();
    return () => ws.close();
  }, []);

  return (
    <header className="h-[90px] px-10 flex items-center justify-between z-20 print:hidden">
      
      {/* Search */}
      <div className="flex items-center flex-1">
        <div className="relative w-[400px] liquid-glass-glow group">
          <div className="relative flex items-center bg-black/80 rounded-xl border border-white/10 overflow-hidden backdrop-blur-xl">
            <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted group-focus-within:text-primary transition-colors" />
            <input 
              type="text" 
              placeholder="Search events, alerts, cases, IOCs..." 
              className="w-full bg-transparent py-2.5 pl-11 pr-12 text-[13px] text-white placeholder:text-muted/60 focus:outline-none transition-all"
            />
            <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1 opacity-60">
              <kbd className="bg-white/5 border border-white/10 rounded px-1.5 py-0.5 text-[10px] font-mono text-muted">Ctrl</kbd>
              <kbd className="bg-white/5 border border-white/10 rounded px-1.5 py-0.5 text-[10px] font-mono text-muted">K</kbd>
            </div>
          </div>
        </div>
      </div>

      {/* Right Side */}
      <div className="flex items-center gap-6">
        
        <TimeRangeSelector />
        <div className="w-[1px] h-6 bg-white/10 mx-2" />
        {/* Live Indicator */}
        <div className="flex items-center gap-2">
          <span className="relative flex h-2 w-2">
            {wsStatus === 'connected' && <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60"></span>}
            <span className={`relative inline-flex rounded-full h-2 w-2 ${
              wsStatus === 'connected' ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.6)]' : 
              wsStatus === 'connecting' ? 'bg-amber-400 animate-pulse' : 
              'bg-red-500'
            }`}></span>
          </span>
          <span className="text-[11px] uppercase tracking-wider text-muted font-medium">
            {wsStatus === 'connected' ? 'LIVE' : wsStatus === 'connecting' ? 'RECONNECTING' : 'OFFLINE'}
          </span>
        </div>

        {/* Date/Time */}
        <div className="flex flex-col items-end text-[13px] text-muted">
          <span>{time.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
          <span className="font-mono text-[12px] mt-0.5">{time.toLocaleTimeString()}</span>
        </div>

        {/* Profile */}
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-[13px] font-medium text-white/90">
            AD
          </div>
          <div className="flex items-center gap-1 cursor-pointer text-[13px] text-white/90 font-medium hover:text-white transition-colors">
            Analyst <ChevronDown size={14} className="text-muted ml-1" />
          </div>
        </div>

      </div>
    </header>
  );
}

function AppLayout() {
  const location = useLocation();
  const isReport = location.pathname.endsWith('/report');

  if (isReport) {
    return (
      <div className="w-full min-h-screen bg-background overflow-y-auto">
        <Routes>
          <Route path="/cases/:id/report" element={<CaseReport />} />
        </Routes>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-full bg-background overflow-hidden selection:bg-primary/30 selection:text-white">
      <Sidebar />
      <main className="flex-1 h-screen flex flex-col relative overflow-hidden">
        <Topbar />
        <div className="flex-1 overflow-y-auto custom-scrollbar overflow-x-hidden p-10 relative z-10">
          <div className="max-w-[1400px] mx-auto">
            <AnimatePresence mode="wait">
              <motion.div
                key={location.pathname}
                initial={{ opacity: 0, y: 10, filter: 'blur(5px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                exit={{ opacity: 0, y: -10, filter: 'blur(5px)' }}
                transition={{ duration: 0.3, ease: 'easeInOut' }}
                className="h-full"
              >
                <Routes location={location} key={location.pathname}>
                  {/* Monitor */}
                  <Route path="/" element={<Dashboard />} />
                  <Route path="/events" element={<LiveEvents />} />
                  <Route path="/alerts" element={<Alerts />} />
                  <Route path="/alerts/:id" element={<AlertDetail />} />
                  
                  {/* Investigate */}
                  <Route path="/cases" element={<Cases />} />
                  <Route path="/cases/:id" element={<CaseInvestigation />} />
                  <Route path="/investigations" element={<DeepInvestigations />} />
                  <Route path="/timeline" element={<Timeline />} />
                  <Route path="/attack-chain" element={<GlobalAttackChain />} />
                  
                  {/* Intelligence */}
                  <Route path="/ti" element={<ThreatIntelligence />} />
                  <Route path="/iocs" element={<IOCs />} />
                  <Route path="/iocs/:id" element={<IOCDetail />} />
                  <Route path="/users" element={<Users />} />
                  <Route path="/users/:username" element={<UserDetail />} />
                  <Route path="/endpoints" element={<Endpoints />} />
                  <Route path="/endpoints/:hostname" element={<EndpointDetail />} />
                  
                  {/* Operate */}
                  <Route path="/ingestion" element={<DataSources />} />
                  <Route path="/ingest" element={<DataSources />} />
                  <Route path="/sources" element={<DataSources />} />
                  <Route path="/rules" element={<DetectionRules />} />
                  
                  {/* Closure & Audit */}
                  <Route path="/reports" element={<Reports />} />
                  <Route path="/settings" element={<SystemHealth />} />
                  
                  {/* Catch-all */}
                  <Route path="*" element={<div className="text-muted text-sm flex items-center justify-center h-full">Module under construction</div>} />
                </Routes>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </main>
    </div>
  );
}

function App() {
  return (
    <TimeRangeProvider>
      <Router>
        <AppLayout />
      </Router>
    </TimeRangeProvider>
  );
}

export default App;
