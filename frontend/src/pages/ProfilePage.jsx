import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { User, Building2, Mail, BadgeCheck, LogOut, Save, Route } from 'lucide-react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ToastProvider';
import api, { getApiErrorMessage } from '../services/api';
import StatusBadge from '../components/StatusBadge';
import { formatDateTime } from '../utils/constants';

const profileSchema = z.object({
  full_name: z.string().trim().min(2, 'Full name must be at least 2 characters'),
  institution: z.string().trim().min(2, 'Institution name is required'),
  student_id: z.string().trim().optional(),
});

export default function ProfilePage() {
  const { user, updateProfile, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [counts, setCounts] = useState({ lostReports: 0, foundReports: 0 });
  const [recoveries, setRecoveries] = useState([]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      full_name: user?.full_name || '',
      institution: user?.institution || '',
      student_id: user?.student_id || '',
    },
  });

  useEffect(() => {
    reset({
      full_name: user?.full_name || '',
      institution: user?.institution || '',
      student_id: user?.student_id || '',
    });
  }, [user, reset]);

  useEffect(() => {
    Promise.all([api.get('/auth/me'), api.get('/recovery')])
      .then(([meRes, recRes]) => {
        setCounts(meRes.data.data.counts || { lostReports: 0, foundReports: 0 });
        setRecoveries(recRes.data.data.recoveries || []);
      })
      .catch(() => {});
  }, []);

  const onSubmit = async (values) => {
    try {
      await updateProfile(values);
      showToast('Profile updated successfully.', 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div
            className="w-14 h-14 rounded-2xl flex items-center justify-center text-white text-xl font-bold shadow-sm"
            style={{ backgroundColor: user?.avatar_color || '#4f46e5' }}
          >
            {(user?.full_name || 'U').slice(0, 2).toUpperCase()}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-slate-900">{user?.full_name}</h2>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 capitalize">
                {user?.role}
              </span>
            </div>
            <p className="text-sm text-slate-500 flex items-center gap-1.5 mt-0.5">
              <Mail className="w-3.5 h-3.5" /> {user?.email}
            </p>
          </div>
        </div>

        <button
          onClick={handleLogout}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-rose-200 text-rose-600 text-sm font-semibold hover:bg-rose-50 self-start sm:self-auto"
        >
          <LogOut className="w-4 h-4" />
          Sign out
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-3 gap-4">
        <Link to="/my-reports" className="bg-white rounded-2xl border border-slate-200 p-4 hover:border-indigo-200 transition">
          <p className="text-xs text-slate-500 font-medium">My Lost Reports</p>
          <p className="text-2xl font-extrabold text-slate-900 mt-1">{counts.lostReports}</p>
        </Link>
        <Link to="/my-reports" className="bg-white rounded-2xl border border-slate-200 p-4 hover:border-indigo-200 transition">
          <p className="text-xs text-slate-500 font-medium">My Found Reports</p>
          <p className="text-2xl font-extrabold text-slate-900 mt-1">{counts.foundReports}</p>
        </Link>
        <Link to="/recovery" className="bg-white rounded-2xl border border-slate-200 p-4 hover:border-indigo-200 transition">
          <p className="text-xs text-slate-500 font-medium">Recovery Cases</p>
          <p className="text-2xl font-extrabold text-slate-900 mt-1">{recoveries.length}</p>
        </Link>
      </div>

      {/* Edit Profile Form */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs">
        <h3 className="font-bold text-slate-900 mb-4">Edit Profile Details</h3>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Full Name</label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  {...register('full_name')}
                  className="w-full pl-10 pr-3.5 py-2 text-sm border border-slate-300 rounded-xl"
                />
              </div>
              {errors.full_name && <p className="mt-1 text-xs text-rose-600">{errors.full_name.message}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">College / Institution</label>
              <div className="relative">
                <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  {...register('institution')}
                  className="w-full pl-10 pr-3.5 py-2 text-sm border border-slate-300 rounded-xl"
                />
              </div>
              {errors.institution && <p className="mt-1 text-xs text-rose-600">{errors.institution.message}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Student ID</label>
              <div className="relative">
                <BadgeCheck className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  {...register('student_id')}
                  className="w-full pl-10 pr-3.5 py-2 text-sm border border-slate-300 rounded-xl"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              {isSubmitting ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>

      {/* Personal Recovery History */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-slate-900 flex items-center gap-2">
            <Route className="w-4 h-4 text-indigo-600" />
            My Recovery History
          </h3>
          <Link to="/recovery" className="text-xs font-semibold text-indigo-600 hover:text-indigo-700">
            Manage Recoveries →
          </Link>
        </div>

        {recoveries.length === 0 ? (
          <p className="text-sm text-slate-500">No recovery history recorded yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {recoveries.map((r) => (
              <div key={r.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                <div>
                  <p className="font-semibold text-slate-900">
                    {r.lost_item_name} ↔ {r.found_item_name}
                  </p>
                  <p className="text-xs text-slate-500">Updated {formatDateTime(r.updated_at)}</p>
                </div>
                <StatusBadge value={r.status} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
