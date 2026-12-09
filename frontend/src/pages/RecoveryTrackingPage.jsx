import { useEffect, useState, useCallback } from 'react';
import { Route, MapPin, CheckCircle2, Clock, ShieldCheck } from 'lucide-react';
import api, { getApiErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ToastProvider';
import StatusBadge from '../components/StatusBadge';
import { RECOVERY_STEPS, formatDateTime } from '../utils/constants';

export default function RecoveryTrackingPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [recoveries, setRecoveries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState({});
  const [updatingId, setUpdatingId] = useState(null);

  const loadRecoveries = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/recovery');
      setRecoveries(res.data.data.recoveries || []);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadRecoveries();
  }, [loadRecoveries]);

  const handleTransition = async (rec, nextStatus, extra = {}) => {
    setUpdatingId(rec.id);
    const formVals = editing[rec.id] || {};
    try {
      const res = await api.patch(`/recovery/${rec.id}/status`, {
        status: nextStatus,
        notes: formVals.notes || extra.notes || undefined,
        handover_location: formVals.handover_location || rec.handover_location || undefined,
        handover_time: formVals.handover_time || rec.handover_time || undefined,
        confirm_party: extra.confirm_party,
      });
      showToast(res.data.message, 'success');
      await loadRecoveries();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        {Array.from({ length: 2 }).map((_, i) => (
          <div key={i} className="h-64 rounded-2xl bg-white border border-slate-200 animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
        <h2 className="text-xl font-bold text-slate-900">Recovery &amp; Handover Tracking</h2>
        <p className="text-sm text-slate-500 mt-1">
          Coordinated by the Recovery Coordination Agent. Contact details remain private; items are marked Recovered only after handover confirmation.
        </p>
      </div>

      {recoveries.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <Route className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="font-bold text-slate-900">No Recovery Workflows Yet</h3>
          <p className="text-sm text-slate-500 mt-1">
            Recovery timelines appear automatically when an AI match is detected for your items.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {recoveries.map((rec) => {
            const currentIdx = Math.max(0, RECOVERY_STEPS.indexOf(rec.status));
            const isOwner = user?.id === rec.owner_id;
            const isFinder = user?.id === rec.finder_id;
            const isAdmin = user?.role === 'admin';
            const canSchedule =
              ['Verification Passed', 'Handover Scheduled'].includes(rec.status) &&
              (isOwner || isFinder || isAdmin);
            const canConfirmHandover =
              ['Verification Passed', 'Handover Scheduled'].includes(rec.status) &&
              (isOwner || isFinder || isAdmin);

            return (
              <div key={rec.id} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-6">
                {/* Header */}
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <h3 className="font-bold text-slate-900 text-base">
                        {rec.lost_item_name} ↔ {rec.found_item_name}
                      </h3>
                      <StatusBadge value={rec.status} />
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      Match Score: <strong>{rec.overall_score}%</strong> · Owner: {rec.owner_name} · Finder: {rec.finder_name}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 text-xs">
                    <span
                      className={`px-2.5 py-1 rounded-lg border font-medium ${
                        rec.owner_confirmed
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-slate-50 text-slate-500 border-slate-200'
                      }`}
                    >
                      Owner: {rec.owner_confirmed ? 'Confirmed' : 'Pending'}
                    </span>
                    <span
                      className={`px-2.5 py-1 rounded-lg border font-medium ${
                        rec.finder_confirmed
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-slate-50 text-slate-500 border-slate-200'
                      }`}
                    >
                      Finder: {rec.finder_confirmed ? 'Confirmed' : 'Pending'}
                    </span>
                  </div>
                </div>

                {/* 7-Stage Stepper */}
                <div className="overflow-x-auto pb-2">
                  <div className="grid grid-cols-7 min-w-[640px] gap-2">
                    {RECOVERY_STEPS.map((step, idx) => {
                      const done = idx <= currentIdx && rec.status !== 'Closed';
                      const active = step === rec.status;
                      return (
                        <div key={step} className="flex flex-col items-center text-center">
                          <div
                            className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border ${
                              active
                                ? 'bg-indigo-600 text-white border-indigo-600 ring-4 ring-indigo-100'
                                : done
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : 'bg-white text-slate-400 border-slate-300'
                            }`}
                          >
                            {done && !active ? '✓' : idx + 1}
                          </div>
                          <span
                            className={`mt-1.5 text-[11px] leading-tight font-medium ${
                              active ? 'text-indigo-700 font-bold' : done ? 'text-slate-700' : 'text-slate-400'
                            }`}
                          >
                            {step}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Handover Coordination Controls */}
                <div className="grid lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-6 space-y-3">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Safe Campus Handover Coordination
                    </h4>
                    <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4 space-y-3 text-xs">
                      <p className="flex items-center gap-1.5 text-slate-700">
                        <MapPin className="w-4 h-4 text-indigo-600 shrink-0" />
                        <span>
                          Handover Point:{' '}
                          <strong>{rec.handover_location || 'Campus Lost & Found Desk (Not scheduled yet)'}</strong>
                        </span>
                      </p>
                      {rec.handover_time && (
                        <p className="flex items-center gap-1.5 text-slate-700">
                          <Clock className="w-4 h-4 text-indigo-600 shrink-0" />
                          <span>Scheduled Time: <strong>{rec.handover_time}</strong></span>
                        </p>
                      )}
                      {rec.handover_notes && (
                        <p className="text-slate-600 bg-white p-2.5 rounded-lg border border-slate-200/70">
                          {rec.handover_notes}
                        </p>
                      )}

                      {canSchedule && (
                        <div className="pt-2 border-t border-slate-200 space-y-2">
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              type="text"
                              placeholder="Handover desk / location"
                              defaultValue={rec.handover_location || ''}
                              onChange={(e) =>
                                setEditing((prev) => ({
                                  ...prev,
                                  [rec.id]: { ...prev[rec.id], handover_location: e.target.value },
                                }))
                              }
                              className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                            />
                            <input
                              type="text"
                              placeholder="e.g., Tomorrow 2:00 PM"
                              defaultValue={rec.handover_time || ''}
                              onChange={(e) =>
                                setEditing((prev) => ({
                                  ...prev,
                                  [rec.id]: { ...prev[rec.id], handover_time: e.target.value },
                                }))
                              }
                              className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                            />
                          </div>
                          <input
                            type="text"
                            placeholder="Optional handover notes..."
                            onChange={(e) =>
                              setEditing((prev) => ({
                                ...prev,
                                [rec.id]: { ...prev[rec.id], notes: e.target.value },
                              }))
                            }
                            className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                          />
                          <div className="flex flex-wrap gap-2 pt-1">
                            <button
                              disabled={updatingId === rec.id}
                              onClick={() => handleTransition(rec, 'Handover Scheduled')}
                              className="px-3 py-1.5 rounded-lg bg-sky-600 text-white font-semibold hover:bg-sky-700"
                            >
                              Schedule Handover
                            </button>
                            {canConfirmHandover && (
                              <button
                                disabled={updatingId === rec.id}
                                onClick={() =>
                                  handleTransition(rec, 'Successfully Recovered', {
                                    confirm_party: isOwner ? 'owner' : isFinder ? 'finder' : undefined,
                                    notes: 'Handover confirmed.',
                                  })
                                }
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Confirm Handover Received
                              </button>
                            )}
                          </div>
                        </div>
                      )}

                      {rec.status === 'Verification Pending' && (
                        <p className="text-amber-700 font-medium flex items-center gap-1.5">
                          <ShieldCheck className="w-4 h-4" />
                          Complete ownership verification before scheduling handover.
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Audit Trail History */}
                  <div className="lg:col-span-6 space-y-3">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Recovery Audit Trail
                    </h4>
                    <div className="space-y-2.5 max-h-52 overflow-y-auto pr-1">
                      {(rec.history || []).map((h) => (
                        <div key={h.id} className="flex items-start gap-2.5 text-xs">
                          <div className="w-2 h-2 rounded-full bg-indigo-600 mt-1.5 shrink-0" />
                          <div>
                            <p className="font-semibold text-slate-800">
                              {h.new_status}
                              {h.changed_by_name ? ` · by ${h.changed_by_name}` : ''}
                            </p>
                            {h.notes && <p className="text-slate-600">{h.notes}</p>}
                            <p className="text-[11px] text-slate-400">{formatDateTime(h.created_at)}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
