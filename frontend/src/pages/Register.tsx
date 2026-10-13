import { useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate, Link } from 'react-router-dom';
import { Lock, User, Loader2, AlertCircle, Mail, CheckCircle2 } from 'lucide-react';
import { VolumetricLogo } from '../components/common/VolumetricLogo';
import apiClient from '../config/api';
import { useAuth } from '../contexts/AuthContext';

export default function Register() {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const navigate = useNavigate();
  const { login } = useAuth();

  const getPasswordStrength = (pass: string) => {
    let strength = 0;
    if (pass.length >= 8) strength += 25;
    if (pass.match(/[A-Z]/)) strength += 25;
    if (pass.match(/[0-9]/)) strength += 25;
    if (pass.match(/[^A-Za-z0-9]/)) strength += 25;
    return strength;
  };

  const strength = getPasswordStrength(password);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username || !password || !confirmPassword) return;
    
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    
    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    
    setLoading(true);
    setError(null);
    
    try {
      // Register
      await apiClient.post('/api/auth/register', {
        username,
        email: email || undefined,
        password,
        confirm_password: confirmPassword
      });
      
      setSuccess(true);
      
      // Auto login
      const formData = new URLSearchParams();
      formData.append('username', username);
      formData.append('password', password);
      
      const res = await apiClient.post('/api/auth/login', formData, {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
      });
      
      const { access_token } = res.data;
      const userRes = await apiClient.get('/api/auth/me', {
        headers: { Authorization: `Bearer ${access_token}` }
      });
      
      setTimeout(() => {
        login(access_token, userRes.data);
        navigate('/');
      }, 1500);
      
    } catch (err: any) {
      console.error(err);
      let detailMsg = 'Registration failed. Please try again.';
      if (typeof err.response?.data?.detail === 'string') {
        detailMsg = err.response.data.detail;
      } else if (Array.isArray(err.response?.data?.detail)) {
        detailMsg = err.response.data.detail.map((d: any) => d.msg || JSON.stringify(d)).join(', ');
      }
      setError(detailMsg);
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-background relative overflow-hidden font-sans">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-primary/10 rounded-full blur-[120px] pointer-events-none opacity-50" />
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="w-full max-w-[400px] z-10 relative">
          <div className="glass-panel p-10 flex flex-col items-center text-center">
            <CheckCircle2 className="text-success w-16 h-16 mb-6" />
            <h2 className="text-[20px] font-medium text-white mb-2">Registration Complete</h2>
            <p className="text-[13px] text-muted">Securing your workspace...</p>
          </div>
        </motion.div>
      </div>
    );
  }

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
          
          <h1 className="text-[20px] font-bold tracking-[0.1em] text-white uppercase mb-2">REGISTER ACCOUNT</h1>
          <p className="text-[13px] text-muted text-center mb-8">Join the SOC operations platform.</p>
          
          {error && (
            <div className="w-full bg-critical/10 border border-critical/30 rounded-lg p-3 mb-6 flex items-start gap-3">
              <AlertCircle className="text-critical shrink-0 mt-0.5" size={16} />
              <p className="text-[12px] text-critical">{error}</p>
            </div>
          )}
          
          <form onSubmit={handleSubmit} className="w-full space-y-4">
            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-muted uppercase tracking-widest ml-1">Username</label>
              <div className="relative">
                <div className="absolute left-3 top-1/2 -translate-y-1/2 text-muted/50"><User size={16} /></div>
                <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} required className="w-full bg-black/40 border border-white/10 rounded-lg py-2.5 pl-10 pr-4 text-[14px] text-white placeholder:text-muted/30 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/30 transition-all" placeholder="analyst_name" />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-muted uppercase tracking-widest ml-1">Email (Optional)</label>
              <div className="relative">
                <div className="absolute left-3 top-1/2 -translate-y-1/2 text-muted/50"><Mail size={16} /></div>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full bg-black/40 border border-white/10 rounded-lg py-2.5 pl-10 pr-4 text-[14px] text-white placeholder:text-muted/30 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/30 transition-all" placeholder="analyst@veylance.local" />
              </div>
            </div>
            
            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-muted uppercase tracking-widest ml-1">Password</label>
              <div className="relative">
                <div className="absolute left-3 top-1/2 -translate-y-1/2 text-muted/50"><Lock size={16} /></div>
                <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required className="w-full bg-black/40 border border-white/10 rounded-lg py-2.5 pl-10 pr-4 text-[14px] text-white focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/30 transition-all" placeholder="••••••••••••" />
              </div>
              {password.length > 0 && (
                <div className="flex gap-1 mt-2 h-1 w-full">
                  <div className={`h-full flex-1 rounded-l-full ${strength >= 25 ? 'bg-critical' : 'bg-white/10'}`} />
                  <div className={`h-full flex-1 ${strength >= 50 ? 'bg-high' : 'bg-white/10'}`} />
                  <div className={`h-full flex-1 ${strength >= 75 ? 'bg-medium' : 'bg-white/10'}`} />
                  <div className={`h-full flex-1 rounded-r-full ${strength >= 100 ? 'bg-success' : 'bg-white/10'}`} />
                </div>
              )}
            </div>

            <div className="space-y-1.5 pt-2">
              <label className="text-[11px] font-medium text-muted uppercase tracking-widest ml-1">Confirm Password</label>
              <div className="relative">
                <div className="absolute left-3 top-1/2 -translate-y-1/2 text-muted/50"><Lock size={16} /></div>
                <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required className="w-full bg-black/40 border border-white/10 rounded-lg py-2.5 pl-10 pr-4 text-[14px] text-white focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/30 transition-all" placeholder="••••••••••••" />
              </div>
            </div>
            
            <button type="submit" disabled={loading || !username || !password || !confirmPassword} className="w-full bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-medium py-3 rounded-lg text-[13px] tracking-wide transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed shadow-[0_0_20px_rgba(6,182,212,0.3)] mt-6 flex justify-center items-center h-[46px]">
              {loading ? <Loader2 className="animate-spin" size={18} /> : "CREATE ACCOUNT"}
            </button>
          </form>
          
          <div className="mt-6 text-[12px] text-muted">
            Already have an account? <Link to="/login" className="text-primary hover:text-cyan-400 transition-colors">Login here</Link>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
