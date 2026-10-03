import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Shield, Search, Filter, X, ArrowRight } from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader';
import apiClient from '../config/api';

const IOC_TYPES = ['ip', 'domain', 'url', 'md5', 'sha1', 'sha256', 'filename'];

const IOC_TYPE_COLORS: Record<string, string> = {
  ip: 'bg-critical/15 text-critical border-critical/30',
  domain: 'bg-high/15 text-high border-high/30',
  url: 'bg-medium/15 text-medium border-medium/30',
  md5: 'bg-primary/15 text-primary border-primary/30',
  sha1: 'bg-primary/15 text-primary border-primary/30',
  sha256: 'bg-primary/15 text-primary border-primary/30',
  filename: 'bg-low/15 text-low border-low/30',
};

interface IOC {
  id: string;
  ioc_type: string;
  ioc_value: string;
  first_seen: string;
  last_seen: string;
  related_events?: string[];
  related_alerts?: string[];
}

export default function IOCs() {
  const navigate = useNavigate();
  const [iocs, setIocs] = useState<IOC[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterType, setFilterType] = useState('');
  const [searchValue, setSearchValue] = useState('');
  const [searchInput, setSearchInput] = useState('');

  const fetchIOCs = async () => {
    try {
      setLoading(true);
      setError(null);
      const params = new URLSearchParams();
      params.set('limit', '200');
      if (filterType) params.set('type', filterType);
      if (searchValue) params.set('query', searchValue);
      const res = await apiClient.get(`/api/iocs?${params.toString()}`);
      setIocs(res.data);
    } catch (err) {
      console.error('Error fetching IOCs', err);
      setError('Failed to fetch IOCs. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchIOCs();
  }, [filterType, searchValue]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchValue(searchInput);
  };

  const clearFilters = () => {
    setFilterType('');
    setSearchInput('');
    setSearchValue('');
  };

  const hasFilters = filterType || searchValue;

  return (
    <div className="space-y-8 pb-12 max-w-[1400px] animate-in fade-in duration-500">
      <PageHeader 
        overline="INTELLIGENCE & ENTITIES // IOC WAREHOUSE"
        title="Indicators of Compromise"
        description="Track and analyze known IOCs across your environment"
      />

      {/* Search & Filters */}
      <div className="flex items-center gap-4 flex-wrap">
        <form onSubmit={handleSearch} className="relative flex-1 max-w-md">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by value..."
            className="w-full pl-9 pr-4 py-2 bg-white/5 border border-white/8 rounded-lg text-[13px] text-white placeholder:text-muted/50 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/20 transition-all"
          />
        </form>

        <div className="flex items-center gap-2 text-[12px] text-muted">
          <Filter size={14} />
          <span className="uppercase tracking-wider font-medium">Type</span>
        </div>

        <div className="flex gap-2 flex-wrap">
          {IOC_TYPES.map(type => (
            <button key={type} onClick={() => setFilterType(filterType === type ? '' : type)}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-medium uppercase tracking-wider border transition-all ${
                filterType === type
                  ? IOC_TYPE_COLORS[type]
                  : 'bg-white/3 text-muted border-white/8 hover:bg-white/5 hover:text-white/70'
              }`}
            >{type}</button>
          ))}
        </div>

        {hasFilters && (
          <button onClick={clearFilters} className="text-[11px] text-muted hover:text-white flex items-center gap-1 transition-colors">
            <X size={12} /> Clear
          </button>
        )}
      </div>

      {/* Error State */}
      {error && (
        <div className="glass-panel p-4 border-critical/20 bg-critical/5">
          <p className="text-[13px] text-critical">{error}</p>
          <button onClick={fetchIOCs} className="text-[12px] text-primary hover:text-primary/80 mt-2 transition-colors">
            Retry
          </button>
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
              <tr className="border-b border-white/10 text-[10px] text-cyan-400/80 uppercase tracking-widest bg-black/40 backdrop-blur-md sticky top-0 z-10">
                <th className="px-6 py-4 font-semibold">Type</th>
                <th className="px-6 py-4 font-semibold">Value</th>
                <th className="px-6 py-4 font-semibold">First Seen</th>
                <th className="px-6 py-4 font-semibold">Last Seen</th>
                <th className="px-6 py-4 font-semibold text-center">Events</th>
                <th className="px-6 py-4 font-semibold text-center">Alerts</th>
                <th className="px-6 py-4 font-semibold text-right"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-6 py-16 text-center text-[13px] text-muted">
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-5 h-5 border-2 border-white/10 border-t-primary rounded-full animate-spin" />
                      Loading IOCs...
                    </div>
                  </td>
                </tr>
              ) : iocs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-16 text-center text-muted">
                    <div className="flex flex-col items-center justify-center gap-3">
                      <Shield size={32} className="opacity-20" />
                      <span className="text-[14px] font-light">
                        {hasFilters ? 'No IOCs match the current filters.' : 'No IOCs found.'}
                      </span>
                      {hasFilters && (
                        <button onClick={clearFilters} className="text-[12px] text-primary hover:text-primary/80 transition-colors">
                          Clear filters
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                iocs.map((ioc, idx) => (
                  <tr key={ioc.id || idx}
                    onClick={() => navigate(`/iocs/${ioc.id}`)}
                    className="hover:bg-white/[0.02] transition-colors group cursor-pointer"
                  >
                    <td className="px-6 py-4">
                      <span className={`text-[10px] px-2.5 py-1 rounded-full border uppercase tracking-widest font-medium ${IOC_TYPE_COLORS[ioc.ioc_type] || 'bg-white/5 text-muted border-white/10'}`}>
                        {ioc.ioc_type}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-[13px] font-mono text-white/90 group-hover:text-white transition-colors max-w-[300px] truncate" title={ioc.ioc_value}>
                      {ioc.ioc_value}
                    </td>
                    <td className="px-6 py-4 text-[11px] text-muted font-mono whitespace-nowrap">
                      {new Date(ioc.first_seen).toLocaleString()}
                    </td>
                    <td className="px-6 py-4 text-[11px] text-muted font-mono whitespace-nowrap">
                      {new Date(ioc.last_seen).toLocaleString()}
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span className="text-[13px] text-white/70 font-medium">{ioc.related_events?.length ?? 0}</span>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span className={`text-[13px] font-medium ${(ioc.related_alerts?.length ?? 0) > 0 ? 'text-critical' : 'text-white/50'}`}>
                        {ioc.related_alerts?.length ?? 0}
                      </span>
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
