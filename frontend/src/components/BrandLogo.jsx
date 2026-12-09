import { Sparkles } from 'lucide-react';

export default function BrandLogo({ compact = false }) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 flex items-center justify-center shadow-sm shadow-indigo-500/25">
        <Sparkles className="w-5 h-5 text-white" />
      </div>
      {!compact && (
        <div className="leading-tight">
          <span className="font-bold text-slate-900 tracking-tight text-lg">FindIt</span>
          <span className="font-bold text-indigo-600 tracking-tight text-lg ml-1">AI</span>
        </div>
      )}
    </div>
  );
}
