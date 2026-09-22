import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { motion, AnimatePresence } from "framer-motion";
import {
  Shield,
  Search,
  Filter,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Info,
  ExternalLink,
  RefreshCw,
  Loader2,
  Globe,
  Hash,
  Link,
  Server,
  FileText,
} from "lucide-react";

interface IOC {
  id: number;
  type: string;
  value: string;
  confidence: number;
  first_seen: string;
  last_seen: string;
  related_events: number;
  reputation: string;
  tags: string[];
  source: string;
}

interface TIStats {
  total: number;
  byType: Record<string, number>;
  byReputation: Record<string, number>;
}

const IOC_TYPE_ICONS: Record<string, React.ReactNode> = {
  ip: <Server className="w-4 h-4" />,
  domain: <Globe className="w-4 h-4" />,
  url: <Link className="w-4 h-4" />,
  hash: <Hash className="w-4 h-4" />,
  file: <FileText className="w-4 h-4" />,
};

const REPUTATION_COLORS: Record<string, string> = {
  malicious: "text-red-400 bg-red-500/10 border-red-500/20",
  suspicious: "text-amber-400 bg-amber-500/10 border-amber-500/20",
  benign: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
  unknown: "text-slate-400 bg-slate-500/10 border-slate-500/20",
};

const REPUTATION_ICONS: Record<string, React.ReactNode> = {
  malicious: <XCircle className="w-4 h-4 text-red-400" />,
  suspicious: <AlertTriangle className="w-4 h-4 text-amber-400" />,
  benign: <CheckCircle className="w-4 h-4 text-emerald-400" />,
  unknown: <Info className="w-4 h-4 text-slate-400" />,
};

export default function ThreatIntelligence() {
  const navigate = useNavigate();
  const [iocs, setIocs] = useState<IOC[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [reputationFilter, setReputationFilter] = useState<string>("all");

  const fetchIOCs = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await axios.get("http://localhost:8001/api/iocs", {
        params: { limit: 200 },
      });
      const data = Array.isArray(res.data) ? res.data : res.data.iocs || [];
      setIocs(data);
    } catch (err: any) {
      setError(err.response?.data?.detail || "Failed to load threat intelligence");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchIOCs();
  }, []);

  const stats: TIStats = useMemo(() => {
    const byType: Record<string, number> = {};
    const byReputation: Record<string, number> = {};

    iocs.forEach((ioc) => {
      byType[ioc.type] = (byType[ioc.type] || 0) + 1;
      const rep = ioc.reputation || "unknown";
      byReputation[rep] = (byReputation[rep] || 0) + 1;
    });

    return { total: iocs.length, byType, byReputation };
  }, [iocs]);

  const filteredIOCs = useMemo(() => {
    return iocs.filter((ioc) => {
      const matchesSearch =
        !searchQuery ||
        ioc.value.toLowerCase().includes(searchQuery.toLowerCase()) ||
        ioc.type.toLowerCase().includes(searchQuery.toLowerCase()) ||
        ioc.source?.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesType = typeFilter === "all" || ioc.type === typeFilter;
      const matchesReputation =
        reputationFilter === "all" || ioc.reputation === reputationFilter;
      return matchesSearch && matchesType && matchesReputation;
    });
  }, [iocs, searchQuery, typeFilter, reputationFilter]);

  const uniqueTypes = useMemo(() => [...new Set(iocs.map((i) => i.type))].sort(), [iocs]);
  const uniqueReputations = useMemo(() => [...new Set(iocs.map((i) => i.reputation || "unknown"))].sort(), [iocs]);

  const formatDate = (d: string) => {
    if (!d) return "—";
    return new Date(d).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[80vh]">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="flex flex-col items-center gap-4"
        >
          <Loader2 className="w-10 h-10 text-cyan-400 animate-spin" />
          <p className="text-slate-400 text-sm tracking-wide">Loading threat intelligence...</p>
        </motion.div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-[80vh]">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-panel p-8 max-w-md text-center"
        >
          <XCircle className="w-12 h-12 text-red-400 mx-auto mb-4" />
          <h2 className="text-lg font-semibold text-slate-100 mb-2">Error Loading Data</h2>
          <p className="text-slate-400 text-sm mb-6">{error}</p>
          <button
            onClick={fetchIOCs}
            className="flex items-center gap-2 mx-auto px-4 py-2 bg-cyan-500/20 text-cyan-300 rounded-lg hover:bg-cyan-500/30 transition-colors text-sm"
          >
            <RefreshCw className="w-4 h-4" />
            Retry
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between"
      >
        <div className="flex items-center gap-3">
          <div className="p-2 bg-cyan-500/10 rounded-lg border border-cyan-500/20">
            <Shield className="w-6 h-6 text-cyan-400" />
          </div>
          <div>
            <h1 className="text-[28px] font-bold text-slate-100 tracking-tight">
              Threat Intelligence
            </h1>
            <p className="text-[10px] uppercase tracking-widest text-slate-500">
              IOC Overview & Reputation Analysis
            </p>
          </div>
        </div>
        <button
          onClick={fetchIOCs}
          className="flex items-center gap-2 px-3 py-1.5 bg-white/5 border border-white/10 rounded-lg text-slate-300 hover:bg-white/10 transition-colors text-[13px]"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh
        </button>
      </motion.div>

      {/* Stats Cards */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
      >
        <div className="glass-panel p-4">
          <p className="text-[10px] uppercase tracking-widest text-slate-500 mb-1">Total IOCs</p>
          <p className="text-2xl font-bold text-slate-100">{stats.total}</p>
        </div>
        {Object.entries(stats.byType)
          .slice(0, 3)
          .map(([type, count]) => (
            <div key={type} className="glass-panel p-4">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[10px] uppercase tracking-widest text-slate-500">{type}</span>
              </div>
              <p className="text-2xl font-bold text-slate-100">{count}</p>
            </div>
          ))}
      </motion.div>

      {/* Reputation Breakdown */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15 }}
        className="glass-panel p-4"
      >
        <p className="text-[10px] uppercase tracking-widest text-slate-500 mb-3">
          Reputation Distribution
        </p>
        <div className="flex flex-wrap gap-3">
          {Object.entries(stats.byReputation).map(([rep, count]) => (
            <div
              key={rep}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-[13px] ${REPUTATION_COLORS[rep] || REPUTATION_COLORS.unknown}`}
            >
              {REPUTATION_ICONS[rep] || REPUTATION_ICONS.unknown}
              <span className="capitalize">{rep}</span>
              <span className="font-semibold">{count}</span>
            </div>
          ))}
        </div>
      </motion.div>

      {/* Filters */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="glass-panel p-4 flex flex-col sm:flex-row gap-3"
      >
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            type="text"
            placeholder="Search IOCs by value, type, or source..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-white/5 border border-white/10 rounded-lg text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500/50"
          />
        </div>
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-slate-500" />
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-sm text-slate-200 focus:outline-none focus:border-cyan-500/50"
          >
            <option value="all">All Types</option>
            {uniqueTypes.map((t) => (
              <option key={t} value={t}>
                {t.toUpperCase()}
              </option>
            ))}
          </select>
          <select
            value={reputationFilter}
            onChange={(e) => setReputationFilter(e.target.value)}
            className="px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-sm text-slate-200 focus:outline-none focus:border-cyan-500/50 capitalize"
          >
            <option value="all">All Reputations</option>
            {uniqueReputations.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>
      </motion.div>

      {/* IOCs Table */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.25 }}
        className="glass-panel overflow-hidden"
      >
        {filteredIOCs.length === 0 ? (
          <div className="p-12 text-center">
            <Shield className="w-12 h-12 text-slate-600 mx-auto mb-3" />
            <p className="text-slate-400 text-sm">No IOCs match the current filters</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-white/5">
                  <th className="text-left px-4 py-3 text-[10px] uppercase tracking-widest text-slate-500 font-medium">
                    Type
                  </th>
                  <th className="text-left px-4 py-3 text-[10px] uppercase tracking-widest text-slate-500 font-medium">
                    Value
                  </th>
                  <th className="text-left px-4 py-3 text-[10px] uppercase tracking-widest text-slate-500 font-medium">
                    Reputation
                  </th>
                  <th className="text-left px-4 py-3 text-[10px] uppercase tracking-widest text-slate-500 font-medium">
                    Confidence
                  </th>
                  <th className="text-left px-4 py-3 text-[10px] uppercase tracking-widest text-slate-500 font-medium">
                    First Seen
                  </th>
                  <th className="text-left px-4 py-3 text-[10px] uppercase tracking-widest text-slate-500 font-medium">
                    Last Seen
                  </th>
                  <th className="text-left px-4 py-3 text-[10px] uppercase tracking-widest text-slate-500 font-medium">
                    Events
                  </th>
                </tr>
              </thead>
              <tbody>
                <AnimatePresence>
                  {filteredIOCs.map((ioc, idx) => (
                    <motion.tr
                      key={ioc.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ delay: idx * 0.02 }}
                      onClick={() => navigate(`/iocs/${ioc.id}`)}
                      className="border-b border-white/5 hover:bg-white/[0.02] cursor-pointer transition-colors group"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2 text-sm text-slate-300">
                          <span className="text-slate-500">
                            {IOC_TYPE_ICONS[ioc.type] || <Hash className="w-4 h-4" />}
                          </span>
                          <span className="uppercase text-[13px]">{ioc.type}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-[13px] text-cyan-300 font-mono group-hover:text-cyan-200 transition-colors">
                          {ioc.value}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[13px] capitalize ${REPUTATION_COLORS[ioc.reputation] || REPUTATION_COLORS.unknown}`}
                        >
                          {REPUTATION_ICONS[ioc.reputation] || REPUTATION_ICONS.unknown}
                          {ioc.reputation || "unknown"}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="w-16 h-1.5 bg-white/5 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-cyan-500/60 rounded-full"
                              style={{ width: `${ioc.confidence || 0}%` }}
                            />
                          </div>
                          <span className="text-[13px] text-slate-400">
                            {ioc.confidence || 0}%
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[13px] text-slate-400">
                        {formatDate(ioc.first_seen)}
                      </td>
                      <td className="px-4 py-3 text-[13px] text-slate-400">
                        {formatDate(ioc.last_seen)}
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-[13px] text-slate-300 font-medium">
                          {ioc.related_events || 0}
                        </span>
                      </td>
                    </motion.tr>
                  ))}
                </AnimatePresence>
              </tbody>
            </table>
          </div>
        )}
      </motion.div>

      {/* External TI Section */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="glass-panel p-6 border border-amber-500/20 bg-amber-500/[0.03]"
      >
        <div className="flex items-start gap-3">
          <div className="p-2 bg-amber-500/10 rounded-lg mt-0.5">
            <ExternalLink className="w-5 h-5 text-amber-400" />
          </div>
          <div>
            <h3 className="text-[15px] font-semibold text-slate-100 mb-1">
              External Threat Intelligence
            </h3>
            <p className="text-[13px] text-slate-400 leading-relaxed mb-3">
              External TI feeds (VirusTotal, AbuseIPDB, OTX, etc.) are currently unavailable.
              Enable optional integrations in Settings → Integrations to enrich IOCs with external
              reputation data and cross-reference with global threat feeds.
            </p>
            <p className="text-[13px] text-slate-400 leading-relaxed">
              The reputation scores shown above are derived from internal heuristics and correlation
              with your organization's event data. For more accurate threat classification, configure
              at least one external TI provider.
            </p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
