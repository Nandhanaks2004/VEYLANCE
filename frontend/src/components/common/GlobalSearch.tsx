import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Loader2, Shield, AlertTriangle, Activity, User, Monitor, Crosshair, Globe } from 'lucide-react';
import apiClient from '../../config/api';

interface SearchResult {
  type: string;
  id: string;
  title: string;
  subtitle: string;
  route: string;
  exact: boolean;
}

export function GlobalSearch() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Ctrl+K shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Click outside to close
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Debounced search
  useEffect(() => {
    if (query.trim().length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const delayDebounceFn = setTimeout(async () => {
      try {
        const res = await apiClient.get(`/api/search?q=${encodeURIComponent(query)}`);
        setResults(res.data.results || []);
        setIsOpen(true);
      } catch (error) {
        console.error('Search error', error);
      } finally {
        setLoading(false);
      }
    }, 400); // 400ms debounce

    return () => clearTimeout(delayDebounceFn);
  }, [query]);

  const handleResultClick = (route: string) => {
    setIsOpen(false);
    setQuery('');
    navigate(route);
  };

  // Grouping results
  const groupedResults = results.reduce((acc, result) => {
    if (!acc[result.type]) acc[result.type] = [];
    acc[result.type].push(result);
    return acc;
  }, {} as Record<string, SearchResult[]>);

  const getIcon = (type: string) => {
    switch (type) {
      case 'case': return <Shield size={14} className="text-primary" />;
      case 'alert': return <AlertTriangle size={14} className="text-critical" />;
      case 'event': return <Activity size={14} className="text-high" />;
      case 'user': return <User size={14} className="text-medium" />;
      case 'endpoint': return <Monitor size={14} className="text-cyan-400" />;
      case 'ioc': return <Crosshair size={14} className="text-amber-400" />;
      case 'indicator': return <Globe size={14} className="text-cyan-400" />;
      default: return <Search size={14} className="text-muted" />;
    }
  };

  return (
    <div ref={wrapperRef} className="relative w-full max-w-[400px] group">
      <div className={`relative flex items-center bg-[#0a0d14] rounded-xl border ${isOpen && query ? 'border-primary/50 shadow-[0_0_15px_rgba(37,99,235,0.2)]' : 'border-white/10 group-focus-within:border-white/30'} overflow-hidden transition-all z-50`}>
        {loading ? (
          <Loader2 size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-primary animate-spin" />
        ) : (
          <Search size={16} className={`absolute left-4 top-1/2 -translate-y-1/2 transition-colors ${isOpen && query ? 'text-primary' : 'text-muted group-focus-within:text-white/70'}`} />
        )}
        <input 
          ref={inputRef}
          type="text" 
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!isOpen && e.target.value.trim().length >= 2) setIsOpen(true);
          }}
          onFocus={() => {
            if (query.trim().length >= 2) setIsOpen(true);
          }}
          placeholder="Search events, alerts, cases..." 
          className="w-full bg-transparent py-2.5 pl-11 pr-4 sm:pr-12 text-[13px] text-white placeholder:text-muted/60 focus:outline-none transition-all"
        />
        <div className="absolute right-3 top-1/2 -translate-y-1/2 hidden sm:flex items-center gap-1 opacity-60 pointer-events-none">
          <kbd className="bg-white/5 border border-white/10 rounded px-1.5 py-0.5 text-[10px] font-mono text-muted">Ctrl</kbd>
          <kbd className="bg-white/5 border border-white/10 rounded px-1.5 py-0.5 text-[10px] font-mono text-muted">K</kbd>
        </div>
      </div>

      {isOpen && query.trim().length >= 2 && (
        <div className="absolute top-[calc(100%+8px)] left-0 w-[min(500px,calc(100vw-2rem))] max-h-[500px] bg-[#050505]/95 backdrop-blur-xl border border-white/10 rounded-xl shadow-[0_20px_50px_rgba(0,0,0,0.8)] overflow-y-auto custom-scrollbar z-50 animate-in slide-in-from-top-2 duration-200">
          {results.length === 0 && !loading ? (
            <div className="p-8 text-center">
              <p className="text-[13px] text-muted font-medium">No matching investigation data found.</p>
              <p className="text-[11px] text-muted/60 mt-1">Try searching for an exact ID, IP, or entity name.</p>
            </div>
          ) : (
            <div className="py-2">
              {Object.entries(groupedResults).map(([type, items]) => (
                <div key={type} className="mb-2 last:mb-0">
                  <div className="px-4 py-1.5 text-[10px] font-semibold text-muted/80 uppercase tracking-widest bg-white/[0.02]">
                    {type === 'ioc' ? 'Threat Indicators' : type.toUpperCase() + 'S'}
                  </div>
                  <div>
                    {items.map((res, i) => (
                      <div 
                        key={i} 
                        onClick={() => handleResultClick(res.route)}
                        className="px-4 py-3 hover:bg-white/[0.04] cursor-pointer flex items-start gap-3 transition-colors border-l-2 border-transparent hover:border-primary group/item"
                      >
                        <div className="mt-0.5">{getIcon(res.type)}</div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-[13px] font-medium text-white/90 truncate group-hover/item:text-primary transition-colors">
                              {res.id}
                            </span>
                            {res.exact && (
                              <span className="px-1.5 py-0.5 rounded bg-primary/20 text-primary text-[9px] uppercase tracking-widest font-semibold border border-primary/20">
                                Exact Match
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-[11px] text-white/70 truncate">{res.title}</span>
                            <span className="text-[11px] text-muted truncate">&bull; {res.subtitle}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
