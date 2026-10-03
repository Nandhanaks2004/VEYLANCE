import { useState, useEffect } from 'react';
import { PageHeader } from '../components/common/PageHeader';
import { GlassPanel } from '../components/common/GlassPanel';
import { mitreApi } from '../services/mitreApi';
import type { MitreTechnique, MitreVersion } from '../services/mitreApi';
import { Grid, Loader2, Maximize2, Minimize2, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface TacticMatrix {
  attack_id: string;
  name: string;
  shortname: string;
  description: string;
  techniques: MitreTechnique[];
}

export default function MitreMatrix() {
  const [loading, setLoading] = useState(true);
  const [matrix, setMatrix] = useState<TacticMatrix[]>([]);
  const [version, setVersion] = useState<MitreVersion | null>(null);
  const [selectedTech, setSelectedTech] = useState<MitreTechnique | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const [vData, mData] = await Promise.all([
          mitreApi.getVersion(),
          mitreApi.getMatrix()
        ]);
        setVersion(vData);
        // Ensure standard MITRE tactic ordering if possible, or leave as is
        setMatrix(mData);

        const params = new URLSearchParams(window.location.search);
        const techId = params.get('technique');
        if (techId) {
          // Find technique in matrix
          for (const tactic of mData) {
            const found = tactic.techniques.find((t: MitreTechnique) => t.attack_id === techId);
            if (found) {
              setSelectedTech(found);
              break;
            }
          }
        }
      } catch (err) {
        console.error("Failed to load MITRE matrix:", err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(err => {
        console.warn(`Error attempting to enable fullscreen: ${err.message}`);
      });
      setIsFullscreen(true);
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
        setIsFullscreen(false);
      }
    }
  };

  return (
    <div className={`flex flex-col space-y-6 animate-in fade-in duration-500 ${isFullscreen ? 'h-screen w-screen fixed inset-0 z-50 p-6 bg-background' : 'h-full'}`}>
      <PageHeader 
        overline="INTELLIGENCE & ENTITIES // ATT&CK MATRIX"
        title={
          <>
            <Grid className="text-primary" size={28} />
            ATT&CK Matrix for Enterprise
          </>
        }
        description="Comprehensive tabular view of attacker tactics and techniques."
        actions={
          <div className="flex items-center gap-6">
            {version && (
              <div className="text-right flex flex-col items-end">
                <div className="text-[11px] text-muted uppercase tracking-widest mb-1">Loaded Dataset</div>
                <div className="text-[13px] font-mono text-cyan-400">
                  v{version.attack_version}
                </div>
              </div>
            )}
            <button 
              onClick={toggleFullscreen}
              className="bg-white/5 hover:bg-white/10 p-2 rounded-lg border border-white/10 transition-colors"
              title={isFullscreen ? "Exit Fullscreen" : "Fullscreen Matrix"}
            >
              {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            </button>
          </div>
        }
      />

      <GlassPanel className="flex-1 overflow-auto custom-scrollbar p-0 relative flex flex-col bg-black/60">
        {loading ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-4 text-primary">
            <Loader2 className="animate-spin" size={32} />
            <span className="text-[12px] uppercase tracking-widest text-muted">Building ATT&CK Matrix...</span>
          </div>
        ) : (
          <div className="flex-1 overflow-auto custom-scrollbar">
            <div className="flex min-w-max p-6 gap-2">
              {matrix.map((tactic) => (
                <div key={tactic.attack_id} className="w-[220px] flex-shrink-0 flex flex-col">
                  {/* Tactic Header */}
                  <div className="bg-primary/10 border-t-2 border-primary border-l border-r border-white/10 p-3 mb-2 sticky top-0 z-10 shadow-[0_10px_20px_-10px_rgba(0,0,0,0.5)]">
                    <div className="text-[11px] text-primary font-mono mb-1">{tactic.attack_id}</div>
                    <div className="font-bold text-[13px] text-white/90 uppercase tracking-wide leading-tight">
                      {tactic.name}
                    </div>
                    <div className="text-[10px] text-muted mt-2">
                      {tactic.techniques.length} techniques
                    </div>
                  </div>

                  {/* Techniques List */}
                  <div className="flex flex-col gap-1.5 pb-10">
                    {tactic.techniques.map(tech => (
                      <button
                        key={tech.attack_id}
                        onClick={() => setSelectedTech(tech)}
                        className={`text-left p-2.5 rounded border text-[11px] transition-all ${
                          selectedTech?.attack_id === tech.attack_id 
                            ? 'bg-cyan-500/20 border-cyan-500/50 shadow-[0_0_15px_rgba(6,182,212,0.15)] ring-1 ring-cyan-500' 
                            : 'bg-white/[0.02] border-white/5 hover:border-white/20 hover:bg-white/[0.05]'
                        }`}
                      >
                        <div className="flex justify-between items-start gap-2 mb-1">
                          <span className="font-mono text-cyan-400 opacity-80 text-[10px]">{tech.attack_id}</span>
                          {tech.type === 'subtechnique' && <span className="text-[8px] bg-white/10 px-1 rounded text-muted">SUB</span>}
                        </div>
                        <div className="text-white/80 font-medium leading-snug line-clamp-2" title={tech.name}>
                          {tech.name}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Selected Technique Slide-over panel */}
        <AnimatePresence>
          {selectedTech && (
            <motion.div 
              initial={{ x: '100%', opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: '100%', opacity: 0 }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="absolute top-0 right-0 bottom-0 w-[400px] bg-black/90 backdrop-blur-2xl border-l border-white/10 p-6 shadow-2xl z-20 flex flex-col"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-4 mb-4">
                <div className="flex items-center gap-3">
                  <span className="text-[14px] font-mono text-cyan-400 bg-cyan-400/10 px-2 py-0.5 rounded font-bold">
                    {selectedTech.attack_id}
                  </span>
                  <h3 className="font-bold text-lg text-white line-clamp-1" title={selectedTech.name}>{selectedTech.name}</h3>
                </div>
                <button onClick={() => setSelectedTech(null)} className="text-muted hover:text-white p-1 rounded hover:bg-white/10 transition-colors">
                  <X size={20} />
                </button>
              </div>
              
              <div className="flex-1 overflow-y-auto custom-scrollbar pr-2 space-y-5">
                <div className="flex flex-wrap gap-2 text-[11px]">
                  <div className="flex items-center gap-1.5 text-slate-300 bg-white/5 px-2 py-1 rounded border border-white/5">
                    <span className="text-muted">Type:</span> 
                    <span className="uppercase tracking-widest">{selectedTech.type}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-slate-300 bg-white/5 px-2 py-1 rounded border border-white/5">
                    <span className="text-muted">Status:</span> 
                    <span className={`uppercase tracking-widest ${selectedTech.status === 'REVOKED' ? 'text-red-400' : 'text-emerald-400'}`}>{selectedTech.status}</span>
                  </div>
                </div>

                {selectedTech.tactics && selectedTech.tactics.length > 0 && (
                  <div>
                    <div className="text-[10px] text-muted uppercase tracking-widest mb-2 font-bold">Tactics</div>
                    <div className="flex flex-wrap gap-2">
                      {selectedTech.tactics.map(t => (
                        <span key={t} className="bg-primary/10 border border-primary/20 text-primary px-2 py-1 rounded text-[11px] capitalize">
                          {t.replace(/-/g, ' ')}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                
                {selectedTech.x_mitre_platforms && selectedTech.x_mitre_platforms.length > 0 && (
                  <div>
                    <div className="text-[10px] text-muted uppercase tracking-widest mb-2 font-bold">Platforms</div>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedTech.x_mitre_platforms.map(p => (
                        <span key={p} className="bg-white/5 border border-white/10 text-white/70 px-2 py-0.5 rounded text-[10px]">
                          {p}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <div className="text-[10px] text-muted uppercase tracking-widest mb-2 font-bold">Description</div>
                  <div className="text-[12px] text-white/70 leading-relaxed whitespace-pre-wrap bg-white/[0.02] p-4 rounded-lg border border-white/5">
                    {selectedTech.description || 'No description provided for this technique.'}
                  </div>
                </div>

                <div className="pt-6 mt-auto">
                  <button 
                    onClick={() => {
                      window.location.href = `/mitre?technique=${selectedTech.attack_id}`;
                    }}
                    className="w-full bg-primary/10 hover:bg-primary/20 text-primary border border-primary/30 rounded-lg py-2 text-[12px] uppercase tracking-widest font-bold transition-all"
                  >
                    Open in Knowledge Base
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </GlassPanel>
    </div>
  );
}
