import { useEffect, useState, useCallback } from 'react';
import { ShieldCheck, Users, Flag, Link2, CheckCircle2, XCircle } from 'lucide-react';
import api, { getApiErrorMessage } from '../services/api';
import { useToast } from '../components/ToastProvider';
import StatusBadge from '../components/StatusBadge';
import { formatDateTime } from '../utils/constants';

export default function AdminPage() {
  const { showToast } = useToast();
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [lostId, setLostId] = useState('');
  const [foundId, setFoundId] = useState('');
  const [linking, setLinking] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/overview');
      setOverview(res.data.data);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Failed to load admin overview.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleRoleToggle = async (u) => {
    const nextRole = u.role === 'admin' ? 'user' : 'admin';
    try {
      await api.patch(`/admin/users/${u.id}/role`, { role: nextRole });
      showToast(`${u.full_name} role updated to ${nextRole}.`, 'success');
      await loadOverview();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleFlagToggle = async (report) => {
    try {
      await api.patch(`/admin/reports/${report.type}/${report.id}/flag`, {
        is_flagged: !report.is_flagged,
      });
      showToast(report.is_flagged ? 'Flag cleared.' : 'Report flagged for review.', 'success');
      await loadOverview();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleReviewDecision = async (sessionId, decision) => {
    try {
      await api.post(`/verification/${sessionId}/review`, {
        decision,
        notes: `Admin manual review: ${decision}`,
      });
      showToast(`Verification session marked as ${decision}.`, 'success');
      await loadOverview();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleManualMatch = async (e) => {
    e.preventDefault();
    if (!lostId || !foundId) return;
    setLinking(true);
    try {
      await api.post('/admin/matches/manual', {
        lost_item_id: Number(lostId),
        found_item_id: Number(foundId),
      });
      showToast('Manual match created and recovery record initialized!', 'success');
      setLostId('');
      setFoundId('');
      await loadOverview();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setLinking(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-28 rounded-2xl bg-white border border-slate-200 animate-pulse" />
        <div className="h-64 rounded-2xl bg-white border border-slate-200 animate-pulse" />
      </div>
    );
  }

  const stats = overview?.stats || {};
  const users = overview?.users || [];
  const queue = overview?.manualReviewQueue || [];
  const reports = overview?.recentReports || [];

  return (
    <div className="space-y-6">
      {/* Admin KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {[
          { label: 'Total Users', value: stats.totalUsers ?? 0 },
          { label: 'Lost Reports', value: stats.totalLost ?? 0 },
          { label: 'Found Reports', value: stats.totalFound ?? 0 },
          { label: 'Potential Matches', value: stats.potentialMatches ?? 0 },
          { label: 'Recovered Items', value: stats.recoveredItems ?? 0 },
          { label: 'Pending Review', value: stats.pendingVerifications ?? 0 },
        ].map((s) => (
          <div key={s.label} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
            <p className="text-xs text-slate-500 font-medium">{s.label}</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1">{s.value}</p>
          </div>
        ))}
      </div>

      {/* Manual Review Verification Queue */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-indigo-600" />
          <h3 className="font-bold text-slate-900">Manual Verification Review Queue</h3>
        </div>
        {queue.length === 0 ? (
          <p className="text-sm text-slate-500">No verification sessions currently require manual admin review.</p>
        ) : (
          <div className="space-y-3">
            {queue.map((item) => (
              <div key={item.id} className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold text-sm text-slate-900">
                    Session #{item.id}: {item.lost_item_name} ↔ {item.found_item_name}
                  </p>
                  <StatusBadge value={item.status} />
                </div>
                <p className="text-xs text-slate-600">
                  Claimant: <strong>{item.claimant_name}</strong> ({item.claimant_email})
                </p>
                <p className="text-xs bg-white p-2.5 rounded-lg border border-amber-200 text-slate-700">
                  <strong>Confidential Finder Clue:</strong> {item.private_clues}
                </p>
                <div className="flex gap-2 pt-1">
                  <button
                    onClick={() => handleReviewDecision(item.id, 'Passed')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Approve Ownership
                  </button>
                  <button
                    onClick={() => handleReviewDecision(item.id, 'Failed')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700"
                  >
                    <XCircle className="w-3.5 h-3.5" /> Reject Claim
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Manual Match Creation + Recent Reports Moderation */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4">
          <h3 className="font-bold text-slate-900 flex items-center gap-2">
            <Link2 className="w-4 h-4 text-indigo-600" />
            Manual Match Linker
          </h3>
          <p className="text-xs text-slate-500">
            Manually link a Lost Item ID and Found Item ID to initiate verification and recovery tracking.
          </p>
          <form onSubmit={handleManualMatch} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Lost Item ID</label>
              <input
                type="number"
                min="1"
                value={lostId}
                onChange={(e) => setLostId(e.target.value)}
                placeholder="e.g., 3"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Found Item ID</label>
              <input
                type="number"
                min="1"
                value={foundId}
                onChange={(e) => setFoundId(e.target.value)}
                placeholder="e.g., 3"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
              />
            </div>
            <button
              type="submit"
              disabled={linking}
              className="w-full py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-60"
            >
              {linking ? 'Creating Match...' : 'Create Manual Match'}
            </button>
          </form>
        </div>

        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4">
          <h3 className="font-bold text-slate-900 flex items-center gap-2">
            <Flag className="w-4 h-4 text-indigo-600" />
            Recent Reports Moderation
          </h3>
          <div className="overflow-x-auto max-h-80">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-500 uppercase">
                  <th className="py-2 pr-3">ID</th>
                  <th className="py-2 pr-3">Type</th>
                  <th className="py-2 pr-3">Item</th>
                  <th className="py-2 pr-3">Reporter</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reports.map((r) => (
                  <tr key={`${r.type}-${r.id}`}>
                    <td className="py-2.5 pr-3 font-mono text-slate-500">#{r.id}</td>
                    <td className="py-2.5 pr-3 uppercase font-semibold">{r.type}</td>
                    <td className="py-2.5 pr-3 font-medium text-slate-900">{r.item_name}</td>
                    <td className="py-2.5 pr-3 text-slate-600">{r.user_name}</td>
                    <td className="py-2.5 pr-3">
                      <StatusBadge value={r.status} />
                    </td>
                    <td className="py-2.5">
                      <button
                        onClick={() => handleFlagToggle(r)}
                        className={`px-2.5 py-1 rounded-lg font-semibold border ${
                          r.is_flagged
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {r.is_flagged ? 'Flagged' : 'Flag'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* User Management */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4">
        <h3 className="font-bold text-slate-900 flex items-center gap-2">
          <Users className="w-4 h-4 text-indigo-600" />
          User Management
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-slate-500 uppercase">
                <th className="py-2 pr-4">Name</th>
                <th className="py-2 pr-4">Email</th>
                <th className="py-2 pr-4">Institution</th>
                <th className="py-2 pr-4">Reports</th>
                <th className="py-2 pr-4">Role</th>
                <th className="py-2 pr-4">Joined</th>
                <th className="py-2">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="py-2.5 pr-4 font-semibold text-slate-900">{u.full_name}</td>
                  <td className="py-2.5 pr-4 text-slate-600">{u.email}</td>
                  <td className="py-2.5 pr-4 text-slate-600">{u.institution}</td>
                  <td className="py-2.5 pr-4 text-slate-600">
                    {u.lost_count}L / {u.found_count}F
                  </td>
                  <td className="py-2.5 pr-4">
                    <span
                      className={`px-2 py-0.5 rounded-full font-semibold uppercase ${
                        u.role === 'admin' ? 'bg-indigo-50 text-indigo-700' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {u.role}
                    </span>
                  </td>
                  <td className="py-2.5 pr-4 text-slate-500">{formatDateTime(u.created_at)}</td>
                  <td className="py-2.5">
                    <button
                      onClick={() => handleRoleToggle(u)}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 font-semibold text-slate-700"
                    >
                      {u.role === 'admin' ? 'Make User' : 'Make Admin'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
