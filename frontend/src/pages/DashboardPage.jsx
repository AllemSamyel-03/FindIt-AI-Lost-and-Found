import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileQuestion,
  PackageCheck,
  Sparkles,
  CheckCircle2,
  ShieldAlert,
  TrendingUp,
  ArrowRight,
  Cpu,
  Clock,
  MapPin,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import api, { getApiErrorMessage } from '../services/api';
import StatusBadge from '../components/StatusBadge';
import { formatDate, formatDateTime } from '../utils/constants';
import { useToast } from '../components/ToastProvider';

export default function DashboardPage() {
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [activity, setActivity] = useState([]);
  const [agentStatus, setAgentStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeReportTab, setActiveReportTab] = useState('lost');

  useEffect(() => {
    let mounted = true;
    async function loadDashboard() {
      try {
        const [statsRes, actRes, agentRes] = await Promise.all([
          api.get('/dashboard/stats'),
          api.get('/dashboard/activity'),
          api.get('/ai/agents/status'),
        ]);
        if (!mounted) return;
        setData(statsRes.data.data);
        setActivity(actRes.data.data.activities || []);
        setAgentStatus(agentRes.data.data);
      } catch (err) {
        if (mounted) showToast(getApiErrorMessage(err, 'Failed to load dashboard data.'), 'error');
      } finally {
        if (mounted) setLoading(false);
      }
    }
    loadDashboard();
    return () => {
      mounted = false;
    };
  }, [showToast]);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-28 rounded-2xl bg-white border border-slate-200" />
          ))}
        </div>
        <div className="h-72 rounded-2xl bg-white border border-slate-200" />
      </div>
    );
  }

  const stats = data?.stats || {};
  const categoryChart = data?.charts?.byCategory || [];
  const recentLost = data?.recentLost || [];
  const recentFound = data?.recentFound || [];
  const recentMatches = data?.recentMatches || [];

  const kpis = [
    { label: 'Total Lost Items', value: stats.totalLost ?? 0, icon: FileQuestion, color: 'text-amber-600 bg-amber-50' },
    { label: 'Total Found Items', value: stats.totalFound ?? 0, icon: PackageCheck, color: 'text-sky-600 bg-sky-50' },
    { label: 'Potential AI Matches', value: stats.potentialMatches ?? 0, icon: Sparkles, color: 'text-indigo-600 bg-indigo-50' },
    { label: 'Successfully Recovered', value: stats.recoveredItems ?? 0, icon: CheckCircle2, color: 'text-emerald-600 bg-emerald-50' },
    { label: 'Pending Verification', value: stats.pendingVerifications ?? 0, icon: ShieldAlert, color: 'text-violet-600 bg-violet-50' },
    { label: 'Avg Match Score', value: `${stats.avgMatchScore ?? 0}%`, icon: TrendingUp, color: 'text-indigo-600 bg-indigo-50' },
  ];

  return (
    <div className="space-y-6">
      {/* Quick Actions Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-indigo-600 via-indigo-600 to-violet-600 text-white p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg sm:text-xl font-bold">FindIt AI Detective Workspace</h2>
          <p className="text-sm text-indigo-100 mt-1">
            6 autonomous agents continuously analyze reports, compare images, and verify ownership.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/report-lost"
            className="px-4 py-2 rounded-xl bg-white text-indigo-700 text-sm font-semibold hover:bg-indigo-50 transition"
          >
            + Report Lost
          </Link>
          <Link
            to="/report-found"
            className="px-4 py-2 rounded-xl bg-indigo-500/40 border border-white/25 text-white text-sm font-semibold hover:bg-indigo-500/60 transition"
          >
            + Report Found
          </Link>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
              <div className="flex items-center justify-between">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${kpi.color}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <p className="mt-3 text-2xl font-extrabold text-slate-900">{kpi.value}</p>
              <p className="text-xs font-medium text-slate-500 mt-0.5">{kpi.label}</p>
            </div>
          );
        })}
      </div>

      {/* Chart + AI Matching Stats */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-slate-900">Lost vs Found Reports by Category</h3>
              <p className="text-xs text-slate-500">Live breakdown from SQLite database</p>
            </div>
          </div>
          <div className="h-64 w-full">
            {categoryChart.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-400">
                No report data available yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryChart} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="category" tick={{ fontSize: 12, fill: '#64748b' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="lost" name="Lost Items" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="found" name="Found Items" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-bold text-slate-900">Recent AI Matches</h3>
                <p className="text-xs text-slate-500">Highest confidence detections</p>
              </div>
              <Link to="/matches" className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1">
                View all <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {recentMatches.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-400">No matches generated yet.</div>
            ) : (
              <div className="space-y-3">
                {recentMatches.map((m) => (
                  <Link
                    key={m.id}
                    to="/matches"
                    className="block rounded-xl border border-slate-200/80 p-3 hover:border-indigo-200 hover:bg-indigo-50/20 transition"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900 truncate">
                        {m.lost_item_name}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 shrink-0">
                        {m.overall_score}%
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500">
                      <span className="truncate">Matched: {m.found_item_name}</span>
                      <StatusBadge value={m.status} />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 text-slate-600 font-medium">
              <Cpu className="w-4 h-4 text-indigo-600" />
              AI Engine:{' '}
              <strong className="text-slate-900">
                {agentStatus?.geminiConfigured ? 'Gemini Hybrid Active' : 'Deterministic Fallback Active'}
              </strong>
            </span>
            <span className="text-emerald-600 font-semibold">{stats.highConfidenceMatches ?? 0} High Matches</span>
          </div>
        </div>
      </div>

      {/* Recent Reports Table + Activity Timeline */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h3 className="font-bold text-slate-900">Recent Campus Reports</h3>
            <div className="inline-flex rounded-xl bg-slate-100 p-1">
              <button
                onClick={() => setActiveReportTab('lost')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                  activeReportTab === 'lost' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                }`}
              >
                Recent Lost ({recentLost.length})
              </button>
              <button
                onClick={() => setActiveReportTab('found')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                  activeReportTab === 'found' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                }`}
              >
                Recent Found ({recentFound.length})
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs uppercase text-slate-500">
                  <th className="py-2.5 pr-4 font-semibold">Item</th>
                  <th className="py-2.5 pr-4 font-semibold">Category</th>
                  <th className="py-2.5 pr-4 font-semibold">Location</th>
                  <th className="py-2.5 pr-4 font-semibold">Date</th>
                  <th className="py-2.5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(activeReportTab === 'lost' ? recentLost : recentFound).map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-4 font-medium text-slate-900">{row.item_name}</td>
                    <td className="py-3 pr-4 text-slate-600 text-xs">{row.category}</td>
                    <td className="py-3 pr-4 text-slate-600 text-xs">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-slate-400" />
                        {activeReportTab === 'lost' ? row.lost_location : row.found_location}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-slate-500 text-xs">
                      {formatDate(activeReportTab === 'lost' ? row.lost_date : row.found_date)}
                    </td>
                    <td className="py-3">
                      <StatusBadge value={row.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
          <h3 className="font-bold text-slate-900 mb-4">Recent Activity Timeline</h3>
          <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
            {activity.map((act, idx) => (
              <div key={`${act.kind}-${act.id}-${idx}`} className="flex items-start gap-3 text-xs">
                <div
                  className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                    act.kind === 'lost'
                      ? 'bg-amber-500'
                      : act.kind === 'found'
                      ? 'bg-sky-500'
                      : 'bg-indigo-600'
                  }`}
                />
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-slate-800 truncate">{act.title}</p>
                  <p className="text-slate-500 truncate">{act.location}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1">
                    <Clock className="w-3 h-3" /> {formatDateTime(act.created_at)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
