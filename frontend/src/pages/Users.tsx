import { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { User, ArrowRight, ShieldAlert, Activity } from 'lucide-react';
import { Badge } from '../components/common/Badge';
import { PageHeader } from '../components/common/PageHeader';

import apiClient from '../config/api';

interface UserRow {
  username: string;
  eventCount: number;
  alertCount: number;
  lastSeen: string | null;
  riskScore: number;
  riskLevel: 'Low' | 'Medium' | 'High';
}

export default function Users() {
  const navigate = useNavigate();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await apiClient.get(`/api/users`);
        setUsers(res.data);
      } catch (err) {
        console.error('Error fetching users', err);
        setError('Failed to load user data.');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const totalEvents = useMemo(() => users.reduce((s, u) => s + u.eventCount, 0), [users]);
  const totalAlerts = useMemo(() => users.reduce((s, u) => s + u.alertCount, 0), [users]);

  return (
    <div className="space-y-8 pb-12 max-w-[1400px] animate-in fade-in duration-500">
      <PageHeader 
        overline="INTELLIGENCE & ENTITIES // IDENTITY PROFILING"
        title="Users & Identities"
        description="Observed user identities and computed risk profiles"
      />

      {/* Summary Cards */}
      {!loading && users.length > 0 && (
        <div className="grid grid-cols-3 gap-5">
          <div className="glass-panel p-6 border-l-2 border-l-blue-500">
            <div className="text-[10px] text-muted uppercase tracking-widest font-medium mb-2 flex items-center gap-2"><User size={14}/> Total Identities</div>
            <div className="text-[28px] font-light text-white">{users.length}</div>
          </div>
          <div className="glass-panel p-6 border-l-2 border-l-primary">
            <div className="text-[10px] text-muted uppercase tracking-widest font-medium mb-2 flex items-center gap-2"><Activity size={14}/> Total Events</div>
            <div className="text-[28px] font-light text-white">{totalEvents.toLocaleString()}</div>
          </div>
          <div className="glass-panel p-6 border-l-2 border-l-red-500">
            <div className="text-[10px] text-muted uppercase tracking-widest font-medium mb-2 flex items-center gap-2"><ShieldAlert size={14}/> Total Alerts</div>
            <div className="text-[28px] font-light text-white">{totalAlerts.toLocaleString()}</div>
          </div>
        </div>
      )}

      {/* Table */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-panel overflow-hidden p-2"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/5 text-[10px] text-muted uppercase tracking-widest bg-black/20">
                <th className="px-6 py-5 font-medium">User Identity</th>
                <th className="px-6 py-5 font-medium">Risk Profile</th>
                <th className="px-6 py-5 font-medium">Event Volume</th>
                <th className="px-6 py-5 font-medium">Correlated Alerts</th>
                <th className="px-6 py-5 font-medium">Last Observed</th>
                <th className="px-6 py-5 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-16 text-center text-[13px] text-muted">
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-5 h-5 border-2 border-white/10 border-t-primary rounded-full animate-spin" />
                      Loading user identities...
                    </div>
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={6} className="px-6 py-16 text-center text-[13px] text-critical">
                    <div className="flex flex-col items-center gap-2">
                      <span>{error}</span>
                    </div>
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-16 text-center text-muted">
                    <div className="flex flex-col items-center justify-center gap-3">
                      <User size={32} className="opacity-20" />
                      <span className="text-[14px] font-light">No user data found in telemetry.</span>
                    </div>
                  </td>
                </tr>
              ) : (
                users.map((user) => (
                  <tr
                    key={user.username}
                    onClick={() => navigate(`/users/${user.username}`)}
                    className="hover:bg-white/[0.04] transition-colors group cursor-pointer"
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-[11px] font-bold text-white/70 tracking-wider">
                          {user.username.slice(0, 2).toUpperCase()}
                        </div>
                        <span className="text-[13px] text-white/90 font-medium group-hover:text-primary transition-colors">
                          {user.username}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                         <Badge severity={user.riskLevel.toLowerCase()}>{user.riskLevel} ({user.riskScore})</Badge>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-[13px] text-white/80 font-mono">{user.eventCount.toLocaleString()}</td>
                    <td className="px-6 py-4">
                      <span className={`text-[13px] font-mono ${user.alertCount > 0 ? 'text-critical' : 'text-muted'}`}>
                        {user.alertCount.toLocaleString()}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-[11px] text-muted font-mono whitespace-nowrap">
                      {user.lastSeen ? new Date(user.lastSeen).toLocaleString() : 'Unknown'}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <ArrowRight size={14} className="text-muted group-hover:text-primary transition-all opacity-0 group-hover:opacity-100 ml-auto" />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </motion.div>
    </div>
  );
}
