import { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Grid2x2, Activity, Diamond, Briefcase, Search, Network, Grid,
  Hexagon, User, Server, AlignEndVertical, FileText, Crosshair, Settings, Layers, BookOpen,
  Menu, X
} from 'lucide-react';
import { TimeRangeProvider } from './contexts/TimeRangeContext';
import { TimeRangeSelector } from './components/common/TimeRangeSelector';
import { GlobalSearch } from './components/common/GlobalSearch';
import Dashboard from './pages/Dashboard';
import Alerts from './pages/Alerts';
import AlertDetail from './pages/AlertDetail';
import Cases from './pages/Cases';
import CaseInvestigation from './pages/CaseInvestigation';
import CaseReport from './pages/CaseReport';
import LiveEvents from './pages/LiveEvents';
import DataSources from './pages/DataSources';
import ScenarioLibrary from './pages/ScenarioLibrary';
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
import MitreKnowledgeBase from './pages/MitreKnowledgeBase';
import MitreMatrix from './pages/MitreMatrix';
import { Loader2 } from 'lucide-react';
import { VolumetricLogo } from './components/common/VolumetricLogo';
import { WS_BASE_URL, API_BASE_URL } from './config/api';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import Login from './pages/Login';
import Register from './pages/Register';
import { Navigate } from 'react-router-dom';

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { token, loading } = useAuth();
  const location = useLocation();

  if (loading) return <div className="h-screen w-screen flex items-center justify-center bg-background"><Loader2 className="animate-spin text-primary" /></div>;
  if (!token) return <Navigate to="/login" state={{ from: location }} replace />;
  return <>{children}</>;
};

const MENU_SECTIONS = [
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
      { icon: BookOpen, label: 'Scenario Library', path: '/scenarios' },
      { icon: Activity, label: 'Data Exploration Workbench', path: '/events' },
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
      { icon: BookOpen, label: 'MITRE Knowledge Base', path: '/mitre' },
      { icon: Grid, label: 'ATT&CK Matrix', path: '/matrix' },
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

function NavMenuContent({ onItemClick }: { onItemClick?: () => void }) {
  const location = useLocation();

  return (
    <div className="flex-1 overflow-y-auto custom-scrollbar py-4 px-4 space-y-6">
      {MENU_SECTIONS.map((section, sIdx) => (
        <div key={sIdx}>
          <div className="text-[10px] text-muted/60 font-semibold uppercase tracking-widest px-4 mb-2">
            {section.title}
          </div>
          <div className="space-y-1">
            {section.items.map((item, idx) => {
              const isActive = location.pathname === item.path || (item.path !== '/' && location.pathname.startsWith(`${item.path}/`));
              return (
                <Link
                  key={idx}
                  to={item.path}
                  onClick={onItemClick}
                  className={`flex items-center gap-4 px-4 py-2.5 rounded-lg text-[13px] transition-all duration-300 group relative overflow-hidden ${
                    isActive ? 'text-white bg-primary/10 border border-primary/20 shadow-[inset_0_0_20px_rgba(37,99,235,0.1)]' : 'text-muted hover:text-white hover:bg-white/[0.04]'
                  }`}
                >
                  {isActive && (
                    <div className="absolute left-0 top-0 bottom-0 w-[3px] bg-gradient-to-b from-cyan-400 to-primary shadow-[0_0_12px_rgba(0,229,255,0.8)] rounded-r-full" />
                  )}
                  <item.icon size={16} strokeWidth={1.5} className={`transition-colors duration-300 z-10 ${isActive ? 'text-cyan-400 drop-shadow-[0_0_8px_rgba(0,229,255,0.6)]' : 'text-slate-400 group-hover:text-slate-200'}`} />
                  <span className={`z-10 ${isActive ? 'font-medium' : 'font-normal'}`}>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function DesktopSidebar() {
  return (
    <aside className="hidden lg:flex w-[260px] h-[calc(100vh-2rem)] my-4 ml-4 rounded-2xl border border-white/5 bg-black/40 backdrop-blur-2xl shadow-2xl flex-col shrink-0 z-20 print:hidden">
      {/* Logo */}
      <div className="px-8 h-[90px] flex items-center gap-4 border-b border-white/5 shrink-0">
        <VolumetricLogo />
        <div className="flex flex-col">
          <span className="font-extrabold tracking-[0.2em] text-[16px] text-white uppercase font-sans">VEYLANCE</span>
          <span className="text-[9px] font-mono font-medium text-cyan-400 tracking-[0.25em] uppercase mt-0.5">FROM SIGNAL TO EVIDENCE</span>
        </div>
      </div>
      
      {/* Nav */}
      <NavMenuContent />
    </aside>
  );
}

function MobileSidebar({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/80 backdrop-blur-md z-40 lg:hidden"
          />
          
          {/* Drawer */}
          <motion.aside
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 220 }}
            className="fixed top-0 bottom-0 left-0 w-[280px] sm:w-[320px] bg-[#070A10]/95 backdrop-blur-2xl border-r border-white/10 z-50 lg:hidden flex flex-col shadow-2xl"
          >
            {/* Header */}
            <div className="px-5 h-[70px] flex items-center justify-between border-b border-white/10 shrink-0">
              <div className="flex items-center gap-3">
                <VolumetricLogo />
                <div className="flex flex-col">
                  <span className="font-extrabold tracking-[0.15em] text-[15px] text-white uppercase font-sans">VEYLANCE</span>
                  <span className="text-[8px] font-mono font-medium text-cyan-400 tracking-[0.2em] uppercase">FROM SIGNAL TO EVIDENCE</span>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-2 rounded-lg bg-white/5 text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
                aria-label="Close navigation"
              >
                <X size={18} />
              </button>
            </div>

            {/* Nav */}
            <NavMenuContent onItemClick={onClose} />
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

function Topbar({ onOpenMobileMenu }: { onOpenMobileMenu: () => void }) {
  const [time, setTime] = useState(new Date());
  const [apiHealth, setApiHealth] = useState<'checking' | 'healthy' | 'offline'>('checking');
  const [wsStatus, setWsStatus] = useState<'connecting' | 'connected' | 'disconnected'>('connecting');
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  
  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let isMounted = true;
    
    // 1. Check API Health
    const checkHealth = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/health`);
        if (res.ok && isMounted) {
          setApiHealth('healthy');
        } else if (isMounted) {
          setApiHealth('offline');
        }
      } catch (err) {
        if (isMounted) setApiHealth('offline');
      }
    };
    checkHealth();
    const healthInterval = setInterval(checkHealth, 30000); // Check every 30s

    // 2. Manage WebSocket with Heartbeat Keep-Alive
    let ws: WebSocket | null = null;
    let reconnectTimeout: ReturnType<typeof setTimeout>;
    let heartbeatInterval: ReturnType<typeof setInterval>;

    const connectWs = () => {
      if (!isMounted) return;
      setWsStatus('connecting');
      
      try {
        ws = new WebSocket(`${WS_BASE_URL}/ws`);
        
        ws.onopen = () => {
          if (isMounted) {
            setWsStatus('connected');
            // Send periodic heartbeat to keep the WebSocket connection active through cloud proxies
            clearInterval(heartbeatInterval);
            heartbeatInterval = setInterval(() => {
              if (ws && ws.readyState === WebSocket.OPEN) {
                try { ws.send('ping'); } catch (e) {}
              }
            }, 15000);
          }
        };
        
        ws.onclose = () => {
          clearInterval(heartbeatInterval);
          if (isMounted) {
            setWsStatus('disconnected');
            clearTimeout(reconnectTimeout);
            reconnectTimeout = setTimeout(connectWs, 3000);
          }
        };
        
        ws.onerror = () => {
          clearInterval(heartbeatInterval);
          if (isMounted) {
            setWsStatus('disconnected');
          }
        };
      } catch (err) {
        clearInterval(heartbeatInterval);
        if (isMounted) {
          setWsStatus('disconnected');
          clearTimeout(reconnectTimeout);
          reconnectTimeout = setTimeout(connectWs, 3000);
        }
      }
    };
    
    connectWs();
    
    return () => {
      isMounted = false;
      clearInterval(healthInterval);
      clearInterval(heartbeatInterval);
      clearTimeout(reconnectTimeout);
      if (ws) {
        ws.onclose = null; // Prevent triggering reconnect flow on unmount
        ws.close();
      }
    };
  }, []);

  return (
    <header className="h-[70px] lg:h-[90px] mt-2 lg:mt-4 px-4 sm:px-6 lg:px-10 flex items-center justify-between z-20 print:hidden gap-3">
      
      {/* Left: Hamburger & Search */}
      <div className="flex items-center gap-3 flex-1">
        <button
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2.5 rounded-xl bg-white/5 border border-white/10 text-slate-300 hover:text-white hover:bg-white/10 transition-colors shrink-0"
          aria-label="Open navigation menu"
        >
          <Menu size={18} />
        </button>

        <div className="w-full max-w-[400px]">
          <GlobalSearch />
        </div>
      </div>

      {/* Right Side */}
      <div className="flex items-center gap-2 sm:gap-4 lg:gap-6">
        
        <div className="hidden xl:flex">
          <TimeRangeSelector />
        </div>
        
        {/* Status Badges for sm+ */}
        <div className="hidden sm:flex items-center gap-3 lg:gap-4 bg-white/5 border border-white/10 rounded-lg px-2.5 py-1.5 lg:px-3">
          {/* API Indicator */}
          <div className="flex items-center gap-1.5 lg:gap-2" title="API Status">
            <span className={`h-1.5 w-1.5 rounded-full ${apiHealth === 'healthy' ? 'bg-emerald-500' : apiHealth === 'checking' ? 'bg-amber-500' : 'bg-red-500'}`}></span>
            <span className="text-[9px] lg:text-[10px] uppercase tracking-wider text-muted font-medium">
              {apiHealth === 'healthy' ? 'API OK' : apiHealth === 'checking' ? 'CHECKING' : 'API ERR'}
            </span>
          </div>

          <div className="w-[1px] h-3 bg-white/10" />
          
          {/* WS Live Indicator */}
          <div className="flex items-center gap-1.5 lg:gap-2" title="Live Event Stream">
            <span className="relative flex h-2 w-2">
              {wsStatus === 'connected' && <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60"></span>}
              <span className={`relative inline-flex rounded-full h-2 w-2 ${
                wsStatus === 'connected' ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.6)]' : 
                wsStatus === 'connecting' ? 'bg-amber-400 animate-pulse' : 
                'bg-red-500'
              }`}></span>
            </span>
            <span className="text-[9px] lg:text-[10px] uppercase tracking-wider text-muted font-medium">
              {wsStatus === 'connected' ? 'STREAM LIVE' : wsStatus === 'connecting' ? 'CONNECTING...' : 'STREAM OFFLINE'}
            </span>
          </div>
        </div>

        {/* Compact Status Indicator for mobile screens < sm */}
        <div className="flex sm:hidden items-center gap-2 bg-white/5 border border-white/10 rounded-lg px-2 py-1.5" title={`API: ${apiHealth}, Stream: ${wsStatus}`}>
          <span className={`h-2 w-2 rounded-full ${apiHealth === 'healthy' ? 'bg-emerald-500' : 'bg-red-500'}`}></span>
          <span className={`h-2 w-2 rounded-full ${wsStatus === 'connected' ? 'bg-emerald-400' : 'bg-red-500'}`}></span>
        </div>

        {/* Date/Time */}
        <div className="hidden md:flex flex-col items-end text-[12px] lg:text-[13px] text-muted">
          <span>{time.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
          <span className="font-mono text-[11px] lg:text-[12px] mt-0.5">{time.toLocaleTimeString()}</span>
        </div>

        {/* Profile */}
        {user && (
          <div className="flex items-center gap-2 lg:gap-3">
            <div className="w-8 h-8 lg:w-9 lg:h-9 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-[12px] lg:text-[13px] font-medium text-white/90 uppercase shrink-0">
              {user.username.substring(0, 2)}
            </div>
            <div className="flex items-center gap-1.5 lg:gap-2 text-[12px] lg:text-[13px] text-white/90 font-medium">
              <span className="hidden sm:inline">{user.username}</span>
              <button onClick={() => { logout(); navigate('/login'); }} className="text-muted hover:text-critical transition-colors p-1" title="Logout">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg>
              </button>
            </div>
          </div>
        )}

      </div>
    </header>
  );
}

function AppLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();
  const isReport = location.pathname.endsWith('/report');
  const isAuthPage = location.pathname === '/login' || location.pathname === '/register';

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  if (isReport) {
    return (
      <div className="w-full min-h-screen bg-background overflow-y-auto">
        <Routes>
          <Route path="/cases/:id/report" element={<ProtectedRoute><CaseReport /></ProtectedRoute>} />
        </Routes>
      </div>
    );
  }

  if (isAuthPage) {
    return (
      <Routes location={location} key={location.pathname}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
      </Routes>
    );
  }

  return (
    <div className="flex h-screen w-full bg-background overflow-hidden selection:bg-primary/30 selection:text-white">
      {/* Desktop Persistent Sidebar */}
      <DesktopSidebar />

      {/* Mobile Drawer Sidebar */}
      <MobileSidebar isOpen={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)} />

      <main className="flex-1 h-screen flex flex-col relative overflow-hidden">
        <Topbar onOpenMobileMenu={() => setMobileMenuOpen(true)} />
        <div className="flex-1 overflow-y-auto custom-scrollbar overflow-x-hidden p-4 sm:p-6 lg:p-10 relative z-10">
          <div className="max-w-[1400px] mx-auto w-full">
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
                  <Route path="/" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
                  <Route path="/events" element={<ProtectedRoute><LiveEvents /></ProtectedRoute>} />
                  <Route path="/alerts" element={<ProtectedRoute><Alerts /></ProtectedRoute>} />
                  <Route path="/alerts/:id" element={<ProtectedRoute><AlertDetail /></ProtectedRoute>} />
                  
                  {/* Investigate */}
                  <Route path="/cases" element={<ProtectedRoute><Cases /></ProtectedRoute>} />
                  <Route path="/cases/:id" element={<ProtectedRoute><CaseInvestigation /></ProtectedRoute>} />
                  <Route path="/investigations" element={<ProtectedRoute><DeepInvestigations /></ProtectedRoute>} />
                  <Route path="/timeline" element={<ProtectedRoute><Timeline /></ProtectedRoute>} />
                  <Route path="/attack-chain" element={<ProtectedRoute><GlobalAttackChain /></ProtectedRoute>} />
                  
                  {/* Intelligence */}
                  <Route path="/ti" element={<ProtectedRoute><ThreatIntelligence /></ProtectedRoute>} />
                  <Route path="/iocs" element={<ProtectedRoute><IOCs /></ProtectedRoute>} />
                  <Route path="/iocs/:id" element={<ProtectedRoute><IOCDetail /></ProtectedRoute>} />
                  <Route path="/users" element={<ProtectedRoute><Users /></ProtectedRoute>} />
                  <Route path="/users/:username" element={<ProtectedRoute><UserDetail /></ProtectedRoute>} />
                  <Route path="/endpoints" element={<ProtectedRoute><Endpoints /></ProtectedRoute>} />
                  <Route path="/endpoints/:hostname" element={<ProtectedRoute><EndpointDetail /></ProtectedRoute>} />
                  
                  {/* Operate */}
                  <Route path="/ingestion" element={<ProtectedRoute><DataSources /></ProtectedRoute>} />
                  <Route path="/ingest" element={<ProtectedRoute><DataSources /></ProtectedRoute>} />
                  <Route path="/sources" element={<ProtectedRoute><DataSources /></ProtectedRoute>} />
                  <Route path="/scenarios" element={<ProtectedRoute><ScenarioLibrary /></ProtectedRoute>} />
                  <Route path="/rules" element={<ProtectedRoute><DetectionRules /></ProtectedRoute>} />
                  
                  {/* Intelligence & MITRE */}
                  <Route path="/mitre" element={<ProtectedRoute><MitreKnowledgeBase /></ProtectedRoute>} />
                  <Route path="/matrix" element={<ProtectedRoute><MitreMatrix /></ProtectedRoute>} />

                  {/* Closure & Audit */}
                  <Route path="/reports" element={<ProtectedRoute><Reports /></ProtectedRoute>} />
                  <Route path="/settings" element={<ProtectedRoute><SystemHealth /></ProtectedRoute>} />
                  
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
    <AuthProvider>
    <TimeRangeProvider>
      <Router>
        <AppLayout />
      </Router>
    </TimeRangeProvider>
    </AuthProvider>
  );
}

export default App;
