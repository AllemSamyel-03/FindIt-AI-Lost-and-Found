import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Settings, Cpu, ShieldCheck, Bell, Lock, ArrowRight } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ToastProvider';

export default function SettingsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [agentInfo, setAgentInfo] = useState(null);
  const [prefs, setPrefs] = useState(() => {
    try {
      return (
        JSON.parse(localStorage.getItem('findit_prefs')) || {
          matchAlerts: true,
          verificationAlerts: true,
          recoveryUpdates: true,
        }
      );
    } catch {
      return { matchAlerts: true, verificationAlerts: true, recoveryUpdates: true };
    }
  });

  useEffect(() => {
    api
      .get('/ai/agents/status')
      .then((res) => setAgentInfo(res.data.data))
      .catch(() => {});
  }, []);

  const togglePref = (key) => {
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    localStorage.setItem('findit_prefs', JSON.stringify(next));
    showToast('Notification preference saved.', 'success');
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs">
        <div className="flex items-center gap-2.5 mb-2">
          <Settings className="w-5 h-5 text-indigo-600" />
          <h2 className="text-xl font-bold text-slate-900">Account &amp; AI System Settings</h2>
        </div>
        <p className="text-sm text-slate-500">
          Manage your notification preferences, privacy controls, and inspect live AI backend configuration.
        </p>
      </div>

      {/* Notification Preferences */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4">
        <h3 className="font-bold text-slate-900 flex items-center gap-2">
          <Bell className="w-4 h-4 text-indigo-600" />
          Notification Preferences
        </h3>
        <div className="divide-y divide-slate-100">
          {[
            { key: 'matchAlerts', label: 'AI Match Alerts', desc: 'Notify when high or medium confidence matches are found.' },
            { key: 'verificationAlerts', label: 'Ownership Verification Updates', desc: 'Alert when verification sessions start or change status.' },
            { key: 'recoveryUpdates', label: 'Handover & Recovery Milestones', desc: 'Notify when campus handovers are scheduled or confirmed.' },
          ].map((item) => (
            <div key={item.key} className="py-3.5 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-slate-900">{item.label}</p>
                <p className="text-xs text-slate-500">{item.desc}</p>
              </div>
              <button
                onClick={() => togglePref(item.key)}
                className={`w-11 h-6 rounded-full transition p-0.5 ${
                  prefs[item.key] ? 'bg-indigo-600' : 'bg-slate-300'
                }`}
                aria-label={`Toggle ${item.label}`}
              >
                <div
                  className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                    prefs[item.key] ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Privacy & Security */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-3">
        <h3 className="font-bold text-slate-900 flex items-center gap-2">
          <Lock className="w-4 h-4 text-indigo-600" />
          Privacy &amp; Security Guarantees
        </h3>
        <ul className="text-sm text-slate-600 space-y-2 list-disc pl-5">
          <li>Private finder clues are stored exclusively on the backend and stripped from public browse and match endpoints.</li>
          <li>Contact emails and student IDs are never exposed to other users during matching or verification.</li>
          <li>Items transition to Successfully Recovered only after dual-party confirmation or administrator verification.</li>
        </ul>
      </div>

      {/* AI Engine Diagnostics */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-slate-900 flex items-center gap-2">
            <Cpu className="w-4 h-4 text-indigo-600" />
            AI Engine Mode
          </h3>
          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700">
            {agentInfo?.geminiConfigured ? 'Gemini Hybrid Active' : 'Deterministic Fallback Active'}
          </span>
        </div>
        <p className="text-xs text-slate-500">
          When <code className="bg-slate-100 px-1.5 py-0.5 rounded">GEMINI_API_KEY</code> is set in the backend{' '}
          <code className="bg-slate-100 px-1.5 py-0.5 rounded">.env</code>, Gemini Vision and NLP enrich image and
          description understanding. Otherwise, FindIt AI runs seamlessly on its deterministic matching engine.
        </p>
      </div>

      {user?.role === 'admin' && (
        <div className="bg-indigo-50 border border-indigo-200 rounded-2xl p-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-6 h-6 text-indigo-600" />
            <div>
              <p className="font-bold text-slate-900 text-sm">Administrator Console</p>
              <p className="text-xs text-slate-600">Review flagged reports, manual verification escalations, and users.</p>
            </div>
          </div>
          <Link
            to="/admin"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700"
          >
            Open Admin Console <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}
    </div>
  );
}
