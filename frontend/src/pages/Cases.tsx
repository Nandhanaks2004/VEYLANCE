import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { Briefcase, ArrowRight } from 'lucide-react';

import { GlassPanel } from '../components/common/GlassPanel';
import { Badge } from '../components/common/Badge';

import { PageHeader } from '../components/common/PageHeader';
import apiClient from '../config/api';

export default function Cases() {
  const [cases, setCases] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchCases = async () => {
      try {
        const res = await apiClient.get(`/api/cases`);
        setCases(res.data);
      } catch (error) {
        console.error("Error fetching cases", error);
      } finally {
        setLoading(false);
      }
    };
    fetchCases();
  }, []);

  return (
    <div className="space-y-8 pb-12 max-w-[1200px] animate-in fade-in duration-500">
      <PageHeader 
        overline="INVESTIGATION & FORENSICS // INCIDENT CASES"
        title="Investigations Workspace"
        description="Manage active security investigations and cases."
      />

      <motion.div 
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <div className="flex flex-col gap-4">
          {loading ? (
            <GlassPanel className="p-16 text-center text-[13px] text-muted flex flex-col items-center justify-center gap-2">
              <div className="w-5 h-5 border-2 border-white/10 border-t-primary rounded-full animate-spin" />
              Loading cases...
            </GlassPanel>
          ) : cases.length === 0 ? (
            <GlassPanel className="p-16 text-center text-muted flex flex-col items-center justify-center gap-3">
              <Briefcase size={32} className="opacity-20" />
              <span className="text-[14px] font-light">No active cases. Escalate an alert to create a case.</span>
            </GlassPanel>
          ) : (
            cases.map((c, i) => (
              <GlassPanel key={i} className="p-0 overflow-hidden hover:border-white/10 transition-colors group">
                <Link 
                  to={`/cases/${c.id}`}
                  className="p-5 sm:px-8 sm:py-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-4 sm:gap-6">
                    <div className={`w-1.5 h-10 rounded-full transition-colors shrink-0 ${c.priority.toLowerCase() === 'critical' ? 'bg-critical' : c.priority.toLowerCase() === 'high' ? 'bg-high' : c.priority.toLowerCase() === 'medium' ? 'bg-medium' : 'bg-low'}`} />
                    <div>
                      <div className="flex flex-wrap items-center gap-2 sm:gap-3 mb-1.5">
                        <Badge severity={c.priority}>{c.priority}</Badge>
                        <h3 className="text-[15px] sm:text-[16px] font-medium text-white/90 group-hover:text-primary transition-colors">{c.title}</h3>
                      </div>
                      <div className="text-[12px] sm:text-[13px] text-muted font-mono">{c.id}</div>
                    </div>
                  </div>
                  
                  <div className="flex flex-wrap items-center gap-4 sm:gap-8 md:gap-14 text-[12px] text-muted border-t md:border-t-0 border-white/5 pt-3 md:pt-0">
                    <div>
                      <div className="text-[10px] uppercase tracking-widest opacity-50 mb-1">Status</div>
                      <div className={`text-white/80 font-medium ${c.status === 'OPEN' ? 'text-primary' : c.status === 'INVESTIGATING' ? 'text-medium' : c.status === 'CONTAINED' ? 'text-success' : 'text-muted'}`}>{c.status}</div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase tracking-widest opacity-50 mb-1">Analyst</div>
                      <div className="text-white/80">{c.assigned_analyst || 'Unassigned'}</div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase tracking-widest opacity-50 mb-1">Updated</div>
                      <div className="text-white/80">{new Date(c.updated_at || c.created_at).toLocaleDateString()}</div>
                    </div>
                    <div className="md:pl-4 md:border-l md:border-white/5 md:h-10 flex items-center ml-auto md:ml-0">
                      <button className="px-3.5 py-1.5 sm:px-4 sm:py-2 bg-white/5 hover:bg-primary/20 text-white hover:text-primary rounded-lg text-[12px] font-medium transition-colors border border-transparent hover:border-primary/30 flex items-center gap-2">
                        Open Dossier <ArrowRight size={14} />
                      </button>
                    </div>
                  </div>
                </Link>
              </GlassPanel>
            ))
          )}
        </div>
      </motion.div>
    </div>
  );
}
