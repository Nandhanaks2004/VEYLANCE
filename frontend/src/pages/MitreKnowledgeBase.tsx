import { useState, useEffect } from 'react';
import { PageHeader } from '../components/common/PageHeader';
import { GlassPanel } from '../components/common/GlassPanel';
import { mitreApi } from '../services/mitreApi';
import type { MitreTechnique, MitreVersion } from '../services/mitreApi';
import { Search, Loader2, Shield, Activity, ShieldAlert, BookOpen } from 'lucide-react';
import { motion } from 'framer-motion';

export default function MitreKnowledgeBase() {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<MitreTechnique[]>([]);
  const [version, setVersion] = useState<MitreVersion | null>(null);
  const [selectedTech, setSelectedTech] = useState<MitreTechnique | null>(null);

  useEffect(() => {
    mitreApi.getVersion().then(v => setVersion(v)).catch(console.error);
    const params = new URLSearchParams(window.location.search);
    const techId = params.get('technique');
    if (techId) {
      setQuery(techId);
      mitreApi.getTechnique(techId).then(tech => {
        if (tech) {
          setResults([tech]);
          setSelectedTech(tech);
        }
      }).catch(console.error);
    }
  }, []);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setSelectedTech(null);
    try {
      const res = await mitreApi.search(query);
      setResults(res);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleSelect = async (id: string) => {
    setLoading(true);
    try {
      const tech = await mitreApi.getTechnique(id);
      setSelectedTech(tech);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-full flex flex-col space-y-6 animate-in fade-in duration-500">
      <PageHeader 
        overline="INTELLIGENCE & ENTITIES // MITRE ATT&CK"
        title={
          <>
            <BookOpen className="text-primary" size={28} />
            ATT&CK Knowledge Base
          </>
        }
        description="Authoritative MITRE ATT&CK metadata and technique mapping."
        actions={
          version && (
            <div className="text-right mr-4 flex flex-col items-end">
              <div className="text-[11px] text-muted uppercase tracking-widest mb-1">Loaded Dataset</div>
              <div className="text-[13px] font-mono text-cyan-400">
                Enterprise v{version.attack_version}
              </div>
            </div>
          )
        }
      />

      <div className="flex gap-6 h-[calc(100vh-200px)]">
        {/* Left pane: Search & Results */}
        <div className="w-1/3 flex flex-col gap-4">
          <GlassPanel className="p-4 shrink-0">
            <form onSubmit={handleSearch} className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted h-4 w-4" />
              <input
                type="text"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Search techniques (e.g. PowerShell, T1059)"
                className="w-full bg-black/40 border border-white/10 rounded-lg pl-10 pr-4 py-2.5 text-sm text-white focus:outline-none focus:border-primary/50 transition-colors"
              />
            </form>
          </GlassPanel>

          <GlassPanel className="flex-1 overflow-y-auto custom-scrollbar p-0">
            {loading && !selectedTech ? (
              <div className="p-8 flex justify-center"><Loader2 className="animate-spin text-primary" /></div>
            ) : results.length > 0 ? (
              <div className="divide-y divide-white/5">
                {results.map(r => (
                  <button
                    key={r.attack_id}
                    onClick={() => handleSelect(r.attack_id)}
                    className="w-full text-left p-4 hover:bg-white/[0.02] transition-colors flex flex-col gap-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[13px] text-cyan-400 font-medium">{r.attack_id}</span>
                      {r.type === 'subtechnique' && <span className="text-[9px] bg-white/10 px-1.5 py-0.5 rounded text-muted">SUB</span>}
                    </div>
                    <span className="text-[14px] text-white/90 truncate">{r.name}</span>
                    {r.tactics && r.tactics.length > 0 && (
                      <span className="text-[10px] text-slate-400 uppercase tracking-widest mt-1 truncate">
                        {r.tactics[0]}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            ) : query && !loading ? (
              <div className="p-8 text-center text-muted text-sm">No techniques found.</div>
            ) : (
              <div className="p-8 text-center text-muted text-sm opacity-50 flex flex-col items-center gap-3">
                <ShieldAlert size={32} />
                <span>Search the MITRE ATT&CK database.</span>
              </div>
            )}
          </GlassPanel>
        </div>

        {/* Right pane: Details */}
        <div className="w-2/3">
          <GlassPanel className="h-full p-6 overflow-y-auto custom-scrollbar">
            {loading && selectedTech === null ? (
              <div className="h-full flex items-center justify-center"><Loader2 className="animate-spin text-primary" /></div>
            ) : selectedTech ? (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
                
                <div className="border-b border-white/10 pb-5">
                  <div className="flex items-center gap-3 mb-2">
                    <span className="text-[14px] font-mono text-cyan-400 bg-cyan-400/10 px-2 py-0.5 rounded font-bold">
                      {selectedTech.attack_id}
                    </span>
                    <h2 className="text-2xl font-bold text-white">{selectedTech.name}</h2>
                  </div>
                  <div className="flex flex-wrap gap-4 mt-4 text-[12px]">
                    <div className="flex items-center gap-2 text-slate-300 bg-black/40 px-3 py-1.5 rounded-lg border border-white/5">
                      <span className="text-muted">Type:</span> 
                      <span className="uppercase tracking-widest font-medium">{selectedTech.type}</span>
                    </div>
                    <div className="flex items-center gap-2 text-slate-300 bg-black/40 px-3 py-1.5 rounded-lg border border-white/5">
                      <span className="text-muted">Status:</span> 
                      <span className={`uppercase tracking-widest font-medium ${selectedTech.status === 'REVOKED' ? 'text-red-400' : 'text-emerald-400'}`}>{selectedTech.status}</span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <div className="text-[10px] text-primary/70 uppercase tracking-widest font-bold flex items-center gap-2">
                      <Activity size={12}/> Tactics
                    </div>
                    <div className="flex flex-col gap-2">
                      {selectedTech.tactics?.map(t => (
                        <div key={t} className="bg-white/[0.03] border border-white/[0.05] rounded-md px-3 py-2 text-[12px] text-white/80 capitalize">
                          {t.replace(/-/g, ' ')}
                        </div>
                      ))}
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <div className="text-[10px] text-primary/70 uppercase tracking-widest font-bold flex items-center gap-2">
                      <Shield size={12}/> Platforms
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {selectedTech.x_mitre_platforms?.map(p => (
                        <span key={p} className="bg-primary/10 text-primary border border-primary/20 px-2 py-1 rounded text-[10px] font-medium uppercase tracking-wider">
                          {p}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="pt-4 space-y-3">
                  <div className="text-[10px] text-primary/70 uppercase tracking-widest font-bold">
                    Description
                  </div>
                  <div className="text-[13px] text-slate-300 leading-relaxed whitespace-pre-wrap bg-black/30 p-5 rounded-xl border border-white/5">
                    {selectedTech.description || 'No description provided.'}
                  </div>
                </div>

                <div className="pt-6 mt-auto">
                  <button 
                    onClick={() => {
                      window.location.href = `/matrix?technique=${selectedTech.attack_id}`;
                    }}
                    className="w-full bg-primary/10 hover:bg-primary/20 text-primary border border-primary/30 rounded-lg py-2 text-[12px] uppercase tracking-widest font-bold transition-all"
                  >
                    View in Matrix
                  </button>
                </div>
              </motion.div>
            ) : (
              <div className="h-full flex items-center justify-center flex-col gap-4 text-muted opacity-50">
                <BookOpen size={48} className="text-slate-600"/>
                <p>Select a technique to view details.</p>
              </div>
            )}
          </GlassPanel>
        </div>
      </div>
    </div>
  );
}
