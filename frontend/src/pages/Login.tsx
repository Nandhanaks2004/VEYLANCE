import { useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { Lock, User, Loader2, AlertCircle, Shield } from 'lucide-react';
import { VolumetricLogo } from '../components/common/VolumetricLogo';
import apiClient from '../config/api';
import { useAuth } from '../contexts/AuthContext';

export default function Login() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  
  const from = (location.state as any)?.from?.pathname || '/';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username || !password) return;
    
    setLoading(true);
    setError(null);
    
    try {
      // OAuth2 requires form data
      const formData = new URLSearchParams();
      formData.append('username', username);
      formData.append('password', password);
      
      const res = await apiClient.post('/api/auth/login', formData, {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
      });
      
      const { access_token } = res.data;
      
      // Fetch user details
      const userRes = await apiClient.get('/api/auth/me', {
        headers: { Authorization: `Bearer ${access_token}` }
      });
      
      login(access_token, userRes.data);
      navigate(from, { replace: true });
    } catch (err: any) {
      console.error(err);
      setError(err.response?.data?.detail || 'Authentication failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-background relative overflow-hidden font-sans">
      
      {/* Background ambient light */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-primary/10 rounded-full blur-[120px] pointer-events-none opacity-50" />
      
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-[440px] z-10 relative px-4 sm:px-0"
      >
        <div className="glass-panel p-6 sm:p-10 flex flex-col items-center">
          
          <div className="mb-6">
            <VolumetricLogo />
          </div>
          
          <h1 className="text-[24px] font-bold tracking-[0.1em] text-white uppercase mb-2">VEYLANCE</h1>
          <p className="text-[13px] text-muted text-center mb-8">Secure access to your security operations workspace.</p>
          
          {error && (
            <div className="w-full bg-critical/10 border border-critical/30 rounded-lg p-3 mb-6 flex items-start gap-3">
              <AlertCircle className="text-critical shrink-0 mt-0.5" size={16} />
              <p className="text-[12px] text-critical">{error}</p>
            </div>
          )}
          
          <form onSubmit={handleSubmit} className="w-full space-y-5">
            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-muted uppercase tracking-widest ml-1">Username or Email</label>
              <div className="relative">
                <div className="absolute left-3 top-1/2 -translate-y-1/2 text-muted/50">
                  <User size={16} />
                </div>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full bg-black/40 border border-white/10 rounded-lg py-2.5 pl-10 pr-4 text-[14px] text-white placeholder:text-muted/30 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/30 transition-all"
                  placeholder="analyst@veylance.local"
                  required
                />
              </div>
            </div>
            
            <div className="space-y-1.5">
              <div className="flex justify-between items-center ml-1">
                <label className="text-[11px] font-medium text-muted uppercase tracking-widest">Password</label>
              </div>
              <div className="relative">
                <div className="absolute left-3 top-1/2 -translate-y-1/2 text-muted/50">
                  <Lock size={16} />
                </div>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-black/40 border border-white/10 rounded-lg py-2.5 pl-10 pr-4 text-[14px] text-white focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/30 transition-all"
                  placeholder="••••••••••••"
                  required
                />
              </div>
            </div>
            
            <button
              type="submit"
              disabled={loading || !username || !password}
              className="w-full bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-medium py-3 rounded-lg text-[13px] tracking-wide transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed shadow-[0_0_20px_rgba(6,182,212,0.3)] mt-4 flex justify-center items-center h-[46px]"
            >
              {loading ? <Loader2 className="animate-spin" size={18} /> : "LOGIN"}
            </button>
          </form>
          
          <div className="mt-8 text-[12px] text-muted/70 flex items-center gap-1.5 border-t border-white/10 pt-6 w-full justify-center">
            <Shield size={12} className="text-primary" />
            <span>Authorized personnel only.</span>
          </div>
          
          <div className="mt-4 text-[12px] text-muted">
            Don't have an account? <Link to="/register" className="text-primary hover:text-cyan-400 transition-colors">Register here</Link>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
