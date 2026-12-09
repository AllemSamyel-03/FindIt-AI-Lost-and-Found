const STYLES = {
  open: 'bg-amber-50 text-amber-700 border-amber-200',
  available: 'bg-sky-50 text-sky-700 border-sky-200',
  with_campus_security: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  matched: 'bg-violet-50 text-violet-700 border-violet-200',
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  Pending: 'bg-amber-50 text-amber-700 border-amber-200',
  verification_in_progress: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  verified: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Passed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Failed: 'bg-rose-50 text-rose-700 border-rose-200',
  'Requires Manual Review': 'bg-orange-50 text-orange-700 border-orange-200',
  rejected: 'bg-slate-100 text-slate-600 border-slate-200',
  incorrect: 'bg-rose-50 text-rose-700 border-rose-200',
  recovered: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  closed: 'bg-slate-100 text-slate-600 border-slate-200',
  high: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  medium: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  low: 'bg-slate-100 text-slate-600 border-slate-200',
  Reported: 'bg-slate-100 text-slate-700 border-slate-200',
  'Potential Match Found': 'bg-violet-50 text-violet-700 border-violet-200',
  'Verification Pending': 'bg-amber-50 text-amber-700 border-amber-200',
  'Verification Passed': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  'Handover Scheduled': 'bg-sky-50 text-sky-700 border-sky-200',
  'Successfully Recovered': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Closed: 'bg-slate-100 text-slate-600 border-slate-200',
};

const LABELS = {
  open: 'Open',
  available: 'Available',
  with_campus_security: 'With Security',
  matched: 'Matched',
  pending: 'Pending Review',
  verification_in_progress: 'Verification Active',
  verified: 'Verified',
  rejected: 'Rejected',
  incorrect: 'Incorrect Match',
  recovered: 'Recovered',
  closed: 'Closed',
  high: 'High Confidence',
  medium: 'Medium Confidence',
  low: 'Low Confidence',
};

export default function StatusBadge({ value, label }) {
  const cls = STYLES[value] || 'bg-slate-100 text-slate-700 border-slate-200';
  const text = label || LABELS[value] || value || 'Unknown';
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${cls}`}>
      {text}
    </span>
  );
}
