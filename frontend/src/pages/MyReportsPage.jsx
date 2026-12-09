import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Trash2, Plus, MapPin, Calendar, Lock, FolderOpen } from 'lucide-react';
import api, { getApiErrorMessage } from '../services/api';
import { useToast } from '../components/ToastProvider';
import StatusBadge from '../components/StatusBadge';
import ConfirmDialog from '../components/ConfirmDialog';
import { formatDate, resolveImageUrl } from '../utils/constants';

export default function MyReportsPage() {
  const { showToast } = useToast();
  const [tab, setTab] = useState('lost');
  const [lostItems, setLostItems] = useState([]);
  const [foundItems, setFoundItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadMine = useCallback(async () => {
    setLoading(true);
    try {
      const [lostRes, foundRes] = await Promise.all([
        api.get('/lost-items', { params: { mine: 'true', limit: 50 } }),
        api.get('/found-items', { params: { mine: 'true', limit: 50 } }),
      ]);
      setLostItems(lostRes.data.data.items || []);
      setFoundItems(foundRes.data.data.items || []);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadMine();
  }, [loadMine]);

  const handleCloseReport = async (type, id) => {
    try {
      const endpoint = type === 'lost' ? `/lost-items/${id}` : `/found-items/${id}`;
      await api.put(endpoint, { status: 'closed' });
      showToast('Report marked as closed.', 'success');
      await loadMine();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const endpoint =
        deleteTarget.type === 'lost'
          ? `/lost-items/${deleteTarget.id}`
          : `/found-items/${deleteTarget.id}`;
      await api.delete(endpoint);
      showToast('Report deleted.', 'success');
      setDeleteTarget(null);
      await loadMine();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const list = tab === 'lost' ? lostItems : foundItems;

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-2xs">
        <div className="inline-flex rounded-xl bg-slate-100 p-1">
          <button
            onClick={() => setTab('lost')}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${
              tab === 'lost' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
            }`}
          >
            My Lost Reports ({lostItems.length})
          </button>
          <button
            onClick={() => setTab('found')}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${
              tab === 'found' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
            }`}
          >
            My Found Reports ({foundItems.length})
          </button>
        </div>

        <Link
          to={tab === 'lost' ? '/report-lost' : '/report-found'}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700"
        >
          <Plus className="w-4 h-4" />
          New {tab === 'lost' ? 'Lost' : 'Found'} Report
        </Link>
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-28 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <FolderOpen className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="font-bold text-slate-900">No {tab} reports submitted yet</h3>
          <p className="text-sm text-slate-500 mt-1">
            Submit a report to activate FindIt AI&apos;s multi-agent search.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {list.map((item) => {
            const loc = tab === 'lost' ? item.lost_location : item.found_location;
            const dt = tab === 'lost' ? item.lost_date : item.found_date;
            return (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs flex flex-col sm:flex-row gap-4 justify-between"
              >
                <div className="flex items-start gap-4">
                  <div className="w-20 h-20 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
                    {item.image_path ? (
                      <img
                        src={resolveImageUrl(item.image_path)}
                        alt={item.item_name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <FolderOpen className="w-6 h-6 text-slate-300" />
                    )}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold text-slate-900">{item.item_name}</h3>
                      <StatusBadge value={item.status} />
                      <span className="text-xs text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-md font-medium">
                        {item.category}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1 max-w-2xl">{item.description}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" /> {loc}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" /> {formatDate(dt)}
                      </span>
                    </div>
                    {tab === 'found' && item.private_clues && (
                      <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-lg">
                        <Lock className="w-3.5 h-3.5" />
                        Private clue (visible only to you): {item.private_clues}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex sm:flex-col items-center sm:items-end justify-end gap-2 shrink-0">
                  {item.status !== 'closed' && item.status !== 'recovered' && (
                    <button
                      onClick={() => handleCloseReport(tab, item.id)}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Close Report
                    </button>
                  )}
                  <button
                    onClick={() => setDeleteTarget({ type: tab, id: item.id, name: item.item_name })}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-rose-200 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Report?"
        description={`Are you sure you want to permanently delete "${deleteTarget?.name}"? Associated matches will also be removed.`}
        confirmLabel="Delete Report"
        loading={deleting}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
