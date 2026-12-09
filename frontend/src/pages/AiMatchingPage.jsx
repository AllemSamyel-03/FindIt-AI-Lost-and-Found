import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Sparkles,
  Play,
  ShieldCheck,
  XCircle,
  AlertOctagon,
  Eye,
  MapPin,
  Calendar,
  Cpu,
  CheckCircle2,
  X,
  ImageOff,
} from 'lucide-react';
import api, { getApiErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ToastProvider';
import StatusBadge from '../components/StatusBadge';
import ConfirmDialog from '../components/ConfirmDialog';
import { resolveImageUrl, formatDate, formatDateTime } from '../utils/constants';

export default function AiMatchingPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [matches, setMatches] = useState([]);
  const [agentInfo, setAgentInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [runningEngine, setRunningEngine] = useState(false);

  const [scope, setScope] = useState('all');
  const [tier, setTier] = useState('All');
  const [selectedMatch, setSelectedMatch] = useState(null);
  const [confirmReject, setConfirmReject] = useState(null); // { match, reason }
  const [rejectLoading, setRejectLoading] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [matchRes, agentRes] = await Promise.all([
        api.get('/matches', { params: { scope, tier } }),
        api.get('/ai/agents/status'),
      ]);
      setMatches(matchRes.data.data.matches || []);
      setAgentInfo(agentRes.data.data);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Failed to load AI matches.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [scope, tier, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRunEngine = async () => {
    setRunningEngine(true);
    try {
      const res = await api.post('/matches/run');
      showToast(res.data.message, 'success');
      await loadData();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Failed to run matching engine.'), 'error');
    } finally {
      setRunningEngine(false);
    }
  };

  const handleRejectConfirm = async () => {
    if (!confirmReject) return;
    setRejectLoading(true);
    try {
      await api.post(`/matches/${confirmReject.match.id}/reject`, {
        reason: confirmReject.reason,
      });
      showToast(
        confirmReject.reason === 'incorrect' ? 'Match flagged as incorrect.' : 'Match rejected.',
        'success'
      );
      setConfirmReject(null);
      setSelectedMatch(null);
      await loadData();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setRejectLoading(false);
    }
  };

  const canVerifyMatch = (match) =>
    user?.role === 'admin' || match.lost_item?.user_id === user?.id;

  const canModifyMatch = (match) =>
    user?.role === 'admin' ||
    match.lost_item?.user_id === user?.id ||
    match.found_item?.user_id === user?.id;

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-slate-900">AI Matching Detective</h2>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-100">
              {matches.length} Active Match{matches.length === 1 ? '' : 'es'}
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Weighted hybrid similarity across Visual (30%), Description (30%), Attributes (20%), Location (10%), and Time (10%).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={scope}
            onChange={(e) => setScope(e.target.value)}
            className="px-3 py-2 text-xs font-semibold border border-slate-200 rounded-xl bg-slate-50"
          >
            <option value="all">All Campus Matches</option>
            <option value="mine">My Reports Only</option>
          </select>

          <select
            value={tier}
            onChange={(e) => setTier(e.target.value)}
            className="px-3 py-2 text-xs font-semibold border border-slate-200 rounded-xl bg-slate-50"
          >
            <option value="All">All Confidence Tiers</option>
            <option value="high">High (80–100%)</option>
            <option value="medium">Medium (60–79%)</option>
          </select>

          <button
            onClick={handleRunEngine}
            disabled={runningEngine}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-xs font-semibold shadow-sm hover:opacity-95 transition disabled:opacity-60"
          >
            <Play className="w-3.5 h-3.5" />
            {runningEngine ? 'Scanning Pool...' : 'Run AI Matching Engine'}
          </button>
        </div>
      </div>

      {/* Matches List */}
      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="h-72 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : matches.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <Sparkles className="w-12 h-12 text-indigo-300 mx-auto mb-3" />
          <h3 className="font-bold text-slate-900">No Potential Matches Found</h3>
          <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
            Click &ldquo;Run AI Matching Engine&rdquo; or submit new lost and found reports to discover high-confidence matches.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {matches.map((match) => (
            <div
              key={match.id}
              className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden hover:border-indigo-200 transition"
            >
              {/* Card Header */}
              <div className="px-5 py-4 bg-slate-50/70 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className={`px-3 py-1.5 rounded-xl font-extrabold text-sm border ${
                      match.overall_score >= 80
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                    }`}
                  >
                    {match.overall_score}% AI Match
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 text-sm">
                        Match #{match.id} · {match.lost_item.category}
                      </span>
                      <StatusBadge value={match.confidence_tier} />
                      <StatusBadge value={match.status} />
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Detected {formatDateTime(match.created_at)}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => setSelectedMatch(match)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    View Match
                  </button>

                  {canVerifyMatch(match) && match.status !== 'recovered' && (
                    <button
                      onClick={() => navigate(`/verification/${match.id}`)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 shadow-2xs"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      {match.verification_session_id ? 'Continue Verification' : 'Start Verification'}
                    </button>
                  )}

                  {canModifyMatch(match) && match.status !== 'recovered' && (
                    <>
                      <button
                        onClick={() => setConfirmReject({ match, reason: 'rejected' })}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Reject
                      </button>
                      <button
                        onClick={() => setConfirmReject({ match, reason: 'incorrect' })}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-rose-200 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                      >
                        <AlertOctagon className="w-3.5 h-3.5" />
                        Incorrect
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Side-by-side comparison + Score Breakdown */}
              <div className="p-5 grid lg:grid-cols-12 gap-6">
                {/* Side-by-Side Image & Item Comparison */}
                <div className="lg:col-span-7 grid sm:grid-cols-2 gap-4">
                  {/* Lost Item */}
                  <div className="rounded-xl border border-slate-200 p-3.5 bg-slate-50/50 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                        Lost Report
                      </span>
                      <span className="text-[11px] text-slate-500">By {match.lost_item.reporter_name}</span>
                    </div>
                    <div className="h-36 rounded-lg bg-white border border-slate-200 overflow-hidden flex items-center justify-center">
                      {match.lost_item.image_path ? (
                        <img
                          src={resolveImageUrl(match.lost_item.image_path)}
                          alt={match.lost_item.item_name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="text-center text-slate-400 text-xs">
                          <ImageOff className="w-6 h-6 mx-auto mb-1" />
                          No photo attached
                        </div>
                      )}
                    </div>
                    <div>
                      <h4 className="font-bold text-sm text-slate-900">{match.lost_item.item_name}</h4>
                      <p className="text-xs text-slate-600 mt-1 line-clamp-2">{match.lost_item.description}</p>
                    </div>
                    <div className="text-[11px] text-slate-500 space-y-1 pt-1 border-t border-slate-200/70">
                      <p className="flex items-center gap-1">
                        <MapPin className="w-3 h-3" /> {match.lost_item.lost_location}
                      </p>
                      <p className="flex items-center gap-1">
                        <Calendar className="w-3 h-3" /> {formatDate(match.lost_item.lost_date)}{' '}
                        {match.lost_item.lost_time || ''}
                      </p>
                    </div>
                  </div>

                  {/* Found Item */}
                  <div className="rounded-xl border border-indigo-200/80 p-3.5 bg-indigo-50/25 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-sky-700 bg-sky-50 border border-sky-200 px-2 py-0.5 rounded">
                        Found Report
                      </span>
                      <span className="text-[11px] text-slate-500">By {match.found_item.finder_name}</span>
                    </div>
                    <div className="h-36 rounded-lg bg-white border border-slate-200 overflow-hidden flex items-center justify-center">
                      {match.found_item.image_path ? (
                        <img
                          src={resolveImageUrl(match.found_item.image_path)}
                          alt={match.found_item.item_name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="text-center text-slate-400 text-xs">
                          <ImageOff className="w-6 h-6 mx-auto mb-1" />
                          No photo attached
                        </div>
                      )}
                    </div>
                    <div>
                      <h4 className="font-bold text-sm text-slate-900">{match.found_item.item_name}</h4>
                      <p className="text-xs text-slate-600 mt-1 line-clamp-2">{match.found_item.description}</p>
                    </div>
                    <div className="text-[11px] text-slate-500 space-y-1 pt-1 border-t border-indigo-100">
                      <p className="flex items-center gap-1">
                        <MapPin className="w-3 h-3" /> {match.found_item.found_location}
                      </p>
                      <p className="flex items-center gap-1">
                        <Calendar className="w-3 h-3" /> {formatDate(match.found_item.found_date)}{' '}
                        {match.found_item.found_time || ''}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Similarity Breakdown & Reasons */}
                <div className="lg:col-span-5 flex flex-col justify-between space-y-4">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5">
                      Similarity Signal Breakdown
                    </h4>
                    <div className="space-y-2">
                      {[
                        { label: 'Image / Visual (30%)', val: match.image_score },
                        { label: 'Description NLP (30%)', val: match.description_score },
                        { label: 'Brand & Attributes (20%)', val: match.attribute_score },
                        { label: 'Location Proximity (10%)', val: match.location_score },
                        { label: 'Timestamp Window (10%)', val: match.time_score },
                      ].map((metric) => (
                        <div key={metric.label}>
                          <div className="flex justify-between text-xs mb-0.5">
                            <span className="text-slate-600 font-medium">{metric.label}</span>
                            <span className="font-bold text-slate-900">{metric.val}%</span>
                          </div>
                          <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-violet-600"
                              style={{ width: `${metric.val}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                      AI Matching Reasons
                    </h4>
                    <ul className="space-y-1.5">
                      {(match.match_reasons || []).map((reason, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-xs text-slate-700">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{reason}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Multi-Agent Pipeline Status Section */}
      {agentInfo && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Cpu className="w-5 h-5 text-indigo-600" />
              <h3 className="font-bold text-slate-900">6-Agent Multi-Agent Orchestrator Status</h3>
            </div>
            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-slate-100 text-slate-700">
              Mode: {agentInfo.geminiConfigured ? 'Gemini API + Deterministic Hybrid' : 'Deterministic Fallback Mode'}
            </span>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {agentInfo.agents.map((ag) => (
              <div key={ag.name} className="rounded-xl border border-slate-200 p-3.5 bg-slate-50/50">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900">{ag.name}</span>
                  <span
                    className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                      ag.lastStatus === 'error'
                        ? 'bg-rose-50 text-rose-700'
                        : ag.lastStatus === 'fallback'
                        ? 'bg-amber-50 text-amber-700'
                        : 'bg-emerald-50 text-emerald-700'
                    }`}
                  >
                    {ag.lastStatus}
                  </span>
                </div>
                <p className="text-[11px] text-indigo-600 font-medium mt-0.5">{ag.role}</p>
                <p className="text-xs text-slate-500 mt-1.5 line-clamp-2">{ag.lastSummary}</p>
                <p className="text-[10px] text-slate-400 mt-2">Executions logged: {ag.totalRuns}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Full Match Detail Modal */}
      {selectedMatch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-slate-900">Match #{selectedMatch.id} Full Inspection</h3>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700">
                  {selectedMatch.overall_score}%
                </span>
              </div>
              <button onClick={() => setSelectedMatch(null)} className="p-1 text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-4 text-sm">
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="rounded-xl border border-slate-200 p-3 space-y-2">
                  <p className="text-xs font-bold text-amber-700 uppercase">Lost: {selectedMatch.lost_item.item_name}</p>
                  <p className="text-xs text-slate-600">{selectedMatch.lost_item.description}</p>
                  <p className="text-xs text-slate-500">
                    Brand: {selectedMatch.lost_item.brand || '—'} · Color: {selectedMatch.lost_item.color || '—'}
                  </p>
                  {selectedMatch.lost_item.image_analysis?.concise_description && (
                    <p className="text-[11px] bg-slate-50 p-2 rounded-lg text-slate-600">
                      <strong>Vision AI:</strong> {selectedMatch.lost_item.image_analysis.concise_description}
                    </p>
                  )}
                </div>
                <div className="rounded-xl border border-indigo-200 p-3 space-y-2">
                  <p className="text-xs font-bold text-sky-700 uppercase">Found: {selectedMatch.found_item.item_name}</p>
                  <p className="text-xs text-slate-600">{selectedMatch.found_item.description}</p>
                  <p className="text-xs text-slate-500">
                    Brand: {selectedMatch.found_item.brand || '—'} · Color: {selectedMatch.found_item.color || '—'}
                  </p>
                  {selectedMatch.found_item.image_analysis?.concise_description && (
                    <p className="text-[11px] bg-indigo-50/50 p-2 rounded-lg text-slate-600">
                      <strong>Vision AI:</strong> {selectedMatch.found_item.image_analysis.concise_description}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                {canVerifyMatch(selectedMatch) && (
                  <button
                    onClick={() => {
                      const id = selectedMatch.id;
                      setSelectedMatch(null);
                      navigate(`/verification/${id}`);
                    }}
                    className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700"
                  >
                    Start Ownership Verification
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmReject)}
        title={confirmReject?.reason === 'incorrect' ? 'Mark as Incorrect Match?' : 'Reject This Match?'}
        description="This will remove the match from active review and close any pending recovery tracking for this pair."
        confirmLabel={confirmReject?.reason === 'incorrect' ? 'Mark Incorrect' : 'Reject Match'}
        loading={rejectLoading}
        onConfirm={handleRejectConfirm}
        onCancel={() => setConfirmReject(null)}
      />
    </div>
  );
}
