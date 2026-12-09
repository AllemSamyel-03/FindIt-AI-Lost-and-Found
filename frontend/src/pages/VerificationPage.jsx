import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ShieldCheck, Lock, CheckCircle2, AlertTriangle, XCircle, ArrowRight } from 'lucide-react';
import api, { getApiErrorMessage } from '../services/api';
import { useToast } from '../components/ToastProvider';
import StatusBadge from '../components/StatusBadge';

export default function VerificationPage() {
  const { matchId } = useParams();
  const { showToast } = useToast();

  const [match, setMatch] = useState(null);
  const [session, setSession] = useState(null);
  const [answers, setAnswers] = useState({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    async function initVerification() {
      setLoading(true);
      setError('');
      try {
        const [matchRes, startRes] = await Promise.all([
          api.get(`/matches/${matchId}`),
          api.post(`/verification/${matchId}/start`),
        ]);
        if (!mounted) return;
        setMatch(matchRes.data.data.match);
        const sess = startRes.data.data.session;
        setSession(sess);

        if (sess?.answers) {
          const prefilled = {};
          sess.answers.forEach((a) => {
            prefilled[a.id] = a.answer;
          });
          setAnswers(prefilled);
        }
      } catch (err) {
        if (mounted) {
          setError(getApiErrorMessage(err, 'Could not initialize verification session.'));
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }
    initVerification();
    return () => {
      mounted = false;
    };
  }, [matchId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!session) return;

    const payload = (session.questions || []).map((q) => ({
      id: q.id,
      answer: (answers[q.id] || '').trim(),
    }));

    if (payload.some((p) => !p.answer)) {
      showToast('Please answer every verification question.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post(`/verification/${session.id}/answer`, { answers: payload });
      setSession(res.data.data.session);
      showToast(`Verification evaluated: ${res.data.data.status}`, 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto bg-white rounded-2xl border border-slate-200 p-8 animate-pulse space-y-4">
        <div className="h-6 bg-slate-200 rounded w-1/3" />
        <div className="h-32 bg-slate-100 rounded-xl" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-2xl mx-auto bg-white rounded-2xl border border-rose-200 p-8 text-center space-y-4">
        <XCircle className="w-12 h-12 text-rose-500 mx-auto" />
        <h2 className="text-lg font-bold text-slate-900">Verification Unavailable</h2>
        <p className="text-sm text-slate-600">{error}</p>
        <Link to="/matches" className="inline-block px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold">
          Back to AI Matches
        </Link>
      </div>
    );
  }

  const status = session?.status || 'Pending';

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Context Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Ownership Verification</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Match #{match?.id}: {match?.lost_item?.item_name} ↔ {match?.found_item?.item_name} ({match?.overall_score}%)
            </p>
          </div>
        </div>
        <StatusBadge value={status} />
      </div>

      {/* Security Notice */}
      <div className="rounded-2xl bg-indigo-50/70 border border-indigo-100 p-4 flex items-start gap-3 text-xs text-indigo-900">
        <Lock className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
        <p>
          Questions below were generated from the finder&apos;s confidential clues. Expected answers are never disclosed,
          and deterministic backend checks enforce verification before handover authorization.
        </p>
      </div>

      {/* Verification Outcome Banner if completed */}
      {status !== 'Pending' && (
        <div
          className={`rounded-2xl border p-5 space-y-3 ${
            status === 'Passed'
              ? 'bg-emerald-50/70 border-emerald-200'
              : status === 'Requires Manual Review'
              ? 'bg-amber-50/70 border-amber-200'
              : 'bg-rose-50/70 border-rose-200'
          }`}
        >
          <div className="flex items-start gap-3">
            {status === 'Passed' ? (
              <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
            ) : status === 'Requires Manual Review' ? (
              <AlertTriangle className="w-6 h-6 text-amber-600 shrink-0" />
            ) : (
              <XCircle className="w-6 h-6 text-rose-600 shrink-0" />
            )}
            <div>
              <h3 className="font-bold text-slate-900">{session?.result || status}</h3>
              <p className="text-sm text-slate-700 mt-1">
                {status === 'Passed'
                  ? 'Ownership verified! Proceed to Recovery Tracking to schedule a safe campus handover.'
                  : status === 'Requires Manual Review'
                  ? 'Your responses were flagged as uncertain or partial and escalated to an administrator for manual review.'
                  : 'Your answers did not sufficiently match the confidential finder clues. Contact campus administration if you believe this is an error.'}
              </p>
            </div>
          </div>

          {session?.evaluation_details && (
            <div className="bg-white rounded-xl border border-slate-200 p-3 space-y-2 text-xs">
              {session.evaluation_details.map((item, idx) => (
                <div key={item.questionId || idx} className="flex items-center justify-between gap-2">
                  <span className="text-slate-600">Question {idx + 1}: {item.note}</span>
                  <span className="font-bold text-slate-900">{item.combinedScore}%</span>
                </div>
              ))}
            </div>
          )}

          {status === 'Passed' && (
            <div className="flex justify-end">
              <Link
                to="/recovery"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
              >
                Go to Recovery Tracking <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          )}
        </div>
      )}

      {/* Questions Form */}
      <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-5">
        <h3 className="font-bold text-slate-900">Answer Verification Questions</h3>

        {(session?.questions || []).map((q, idx) => (
          <div key={q.id} className="space-y-2">
            <label className="block text-sm font-semibold text-slate-800">
              {idx + 1}. {q.prompt}
            </label>
            <textarea
              rows={2}
              disabled={status === 'Passed'}
              value={answers[q.id] || ''}
              onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
              placeholder="Enter specific details from memory..."
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 disabled:bg-slate-50"
            />
          </div>
        ))}

        {status !== 'Passed' && (
          <div className="flex items-center justify-between pt-2">
            <Link to="/matches" className="text-sm font-medium text-slate-600 hover:text-slate-900">
              ← Back to Matches
            </Link>
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-sm font-semibold hover:opacity-95 transition disabled:opacity-60"
            >
              {submitting ? 'Evaluating Answers...' : 'Submit Verification Answers'}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
