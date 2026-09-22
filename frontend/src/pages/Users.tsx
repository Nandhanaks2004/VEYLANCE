import { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { User, ArrowRight } from 'lucide-react';
import axios from 'axios';

interface UserRow {
  username: string;
  eventCount: number;
  alertCount: number;
  lastSeen: string;
}

export default function Users() {
  const navigate = useNavigate();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [eventsRes, alertsRes] = await Promise.all([
          axios.get('http://localhost:8001/api/events?limit=500'),
          axios.get('http://localhost:8001/api/alerts?limit=500'),
        ]);

        const events = eventsRes.data;
        const alerts = alertsRes.data;

        const userMap = new Map<string, UserRow>();

        for (const event of events) {
          const username = event.username || 'unknown';
          if (!userMap.has(username)) {
            userMap.set(username, {
              username,
              eventCount: 0,
              alertCount: 0,
              lastSeen: event.timestamp,
            });
          }
          const row = userMap.get(username)!;
          row.eventCount++;
          if (new Date(event.timestamp) > new Date(row.lastSeen)) {
            row.lastSeen = event.timestamp;
          }
        }

        for (const alert of alerts) {
          const username = alert.username || 'unknown';
          if (userMap.has(username)) {
            userMap.get(username)!.alertCount++;
          } else {
            userMap.set(username, {
              username,
              eventCount: 0,
              alertCount: 1,
              lastSeen: alert.timestamp,
            });
          }
        }

        const sorted = Array.from(userMap.values()).sort(
          (a, b) => new Date(b.lastSeen).getTime() - new Date(a.lastSeen).getTime()
        );

        setUsers(sorted);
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
      <header className="mb-10">
        <h1 className="text-[28px] font-light tracking-tight text-white mb-2">Users</h1>
        <p className="text-[14px] text-muted font-light">Observed user identities across all ingested events and alerts</p>
      </header>

      {/* Summary Cards */}
      {!loading && users.length > 0 && (
        <div className="grid grid-cols-3 gap-5">
          <div className="glass-panel p-6">
            <div className="text-[10px] text-muted uppercase tracking-widest font-medium mb-2">Total Users</div>
            <div className="text-[28px] font-light text-white">{users.length}</div>
          </div>
          <div className="glass-panel p-6">
            <div className="text-[10px] text-muted uppercase tracking-widest font-medium mb-2">Total Events</div>
            <div className="text-[28px] font-light text-white">{totalEvents.toLocaleString()}</div>
          </div>
          <div className="glass-panel p-6">
            <div className="text-[10px] text-muted uppercase tracking-widest font-medium mb-2">Total Alerts</div>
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
              <tr className="border-b border-white/5 text-[10px] text-muted uppercase tracking-widest">
                <th className="px-6 py-5 font-medium">User</th>
                <th className="px-6 py-5 font-medium">Events</th>
                <th className="px-6 py-5 font-medium">Alerts</th>
                <th className="px-6 py-5 font-medium">Last Seen</th>
                <th className="px-6 py-5 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-6 py-16 text-center text-[13px] text-muted">
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-5 h-5 border-2 border-white/10 border-t-primary rounded-full animate-spin" />
                      Loading users...
                    </div>
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={5} className="px-6 py-16 text-center text-[13px] text-critical">
                    <div className="flex flex-col items-center gap-2">
                      <span>{error}</span>
                    </div>
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-16 text-center text-muted">
                    <div className="flex flex-col items-center justify-center gap-3">
                      <User size={32} className="opacity-20" />
                      <span className="text-[14px] font-light">No user data found. Ingest events to begin.</span>
                    </div>
                  </td>
                </tr>
              ) : (
                users.map((user) => (
                  <tr
                    key={user.username}
                    onClick={() => navigate(`/users/${user.username}`)}
                    className="hover:bg-white/[0.02] transition-colors group cursor-pointer"
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-[11px] font-medium text-white/70">
                          {user.username.slice(0, 2).toUpperCase()}
                        </div>
                        <span className="text-[13px] text-white/90 font-medium group-hover:text-primary transition-colors">
                          {user.username}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-[13px] text-white/80 font-mono">{user.eventCount.toLocaleString()}</td>
                    <td className="px-6 py-4">
                      <span className={`text-[13px] font-mono ${user.alertCount > 0 ? 'text-critical' : 'text-muted'}`}>
                        {user.alertCount.toLocaleString()}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-[11px] text-muted font-mono whitespace-nowrap">
                      {new Date(user.lastSeen).toLocaleString()}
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
