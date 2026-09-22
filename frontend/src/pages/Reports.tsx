import { useState, useEffect } from 'react';
import axios from 'axios';
import { GlassPanel } from '../components/common/GlassPanel';
import { Badge } from '../components/common/Badge';
import { FileText, Download, Clock, ShieldAlert } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function Reports() {
  const [cases, setCases] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchCases = async () => {
      try {
        const res = await axios.get('http://localhost:8001/api/cases');
        // Show all cases that might have reports (prefer contained/closed but show all for demo)
        setCases(res.data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchCases();
  }, []);

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-500">
      <header className="mb-8">
        <h1 className="text-[28px] font-light tracking-tight text-white mb-2">Incident Reports</h1>
        <p className="text-[14px] text-muted font-light">Library of all generated incident briefs and post-mortems.</p>
      </header>

      {loading ? (
        <div className="h-40 flex items-center justify-center text-muted">Loading reports...</div>
      ) : cases.length === 0 ? (
        <div className="h-40 flex items-center justify-center text-muted">No cases found.</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {cases.map((c) => (
            <GlassPanel key={c.id} className="p-6 flex flex-col hover:border-white/20 transition-all group">
              <div className="flex justify-between items-start mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
                    <FileText className="text-primary w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-[15px] font-medium text-white group-hover:text-primary transition-colors">{c.id}</h3>
                    <p className="text-[12px] text-muted">{new Date(c.created_at).toLocaleDateString()}</p>
                  </div>
                </div>
                <Badge severity={c.priority}>{c.priority}</Badge>
              </div>

              <div className="mb-6 flex-1">
                <h4 className="text-[13px] text-white/90 mb-2">{c.title || 'Untitled Incident Investigation'}</h4>
                <div className="flex items-center gap-4 text-[11px] text-muted font-mono mt-4 bg-black/20 p-3 rounded-lg border border-white/5">
                  <div className="flex items-center gap-1.5"><ShieldAlert size={12}/> {c.status}</div>
                  <div className="flex items-center gap-1.5"><Clock size={12}/> {new Date(c.updated_at).toLocaleTimeString()}</div>
                </div>
              </div>

              <div className="flex items-center gap-3 mt-auto pt-4 border-t border-white/5">
                <button 
                  onClick={() => navigate(`/cases/${c.id}/report`)}
                  className="flex-1 bg-white/5 hover:bg-white/10 text-white border border-white/10 px-4 py-2 rounded-lg text-[12px] transition-colors flex items-center justify-center gap-2"
                >
                  <FileText size={14} /> View Web Report
                </button>
              </div>
            </GlassPanel>
          ))}
        </div>
      )}
    </div>
  );
}
