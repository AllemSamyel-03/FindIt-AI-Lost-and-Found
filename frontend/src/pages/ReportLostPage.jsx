import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Upload, Sparkles, CheckCircle2, ArrowRight, Image as ImageIcon, X } from 'lucide-react';
import api, { getApiErrorMessage } from '../services/api';
import { ITEM_CATEGORIES, CAMPUS_LOCATIONS } from '../utils/constants';
import { useToast } from '../components/ToastProvider';
import StatusBadge from '../components/StatusBadge';

const lostFormSchema = z.object({
  item_name: z.string().trim().min(2, 'Item name is required'),
  category: z.enum(ITEM_CATEGORIES),
  description: z.string().trim().min(10, 'Please enter at least 10 characters describing the item'),
  brand: z.string().trim().optional(),
  color: z.string().trim().optional(),
  lost_date: z.string().min(1, 'Date lost is required'),
  lost_time: z.string().optional(),
  lost_location: z.string().trim().min(2, 'Location lost is required'),
  identifying_features: z.string().trim().optional(),
  contact_preference: z.enum(['in_app', 'campus_desk', 'verified_only']).default('in_app'),
});

export default function ReportLostPage() {
  const { showToast } = useToast();
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [imageError, setImageError] = useState('');
  const [aiPreview, setAiPreview] = useState(null);
  const [analyzingText, setAnalyzingText] = useState(false);
  const [submissionResult, setSubmissionResult] = useState(null);

  const {
    register,
    handleSubmit,
    getValues,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(lostFormSchema),
    defaultValues: {
      category: 'Electronics',
      lost_date: new Date().toISOString().slice(0, 10),
      contact_preference: 'in_app',
    },
  });

  const handleImageChange = (e) => {
    setImageError('');
    const file = e.target.files?.[0];
    if (!file) return;

    const validTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      setImageError('Only JPEG, PNG, and WebP images are supported.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setImageError('Image must be 5 MB or smaller.');
      return;
    }

    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const clearImage = () => {
    setImageFile(null);
    setImagePreview('');
    setImageError('');
  };

  const handlePreviewAiAnalysis = async () => {
    const vals = getValues();
    if (!vals.description || vals.description.trim().length < 5) {
      showToast('Enter at least a short description to preview AI extraction.', 'error');
      return;
    }
    setAnalyzingText(true);
    try {
      const res = await api.post('/ai/analyze-description', {
        item_name: vals.item_name,
        category: vals.category,
        description: vals.description,
        brand: vals.brand,
        color: vals.color,
      });
      const attrs = res.data.data.structuredAttributes;
      setAiPreview(attrs);
      if (attrs.brand && !vals.brand) setValue('brand', attrs.brand);
      if (attrs.color && !vals.color) setValue('color', attrs.color);
      showToast('AI Report Understanding Agent extracted attributes!', 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setAnalyzingText(false);
    }
  };

  const onSubmit = async (values) => {
    try {
      const formData = new FormData();
      Object.entries(values).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '') {
          formData.append(k, v);
        }
      });
      if (imageFile) {
        formData.append('image', imageFile);
      }

      const res = await api.post('/lost-items', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      setSubmissionResult(res.data.data);
      showToast('Lost item reported and analyzed by FindIt AI!', 'success');
      reset({
        category: 'Electronics',
        lost_date: new Date().toISOString().slice(0, 10),
        contact_preference: 'in_app',
      });
      clearImage();
      setAiPreview(null);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Failed to submit lost report.'), 'error');
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {submissionResult && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <h3 className="font-bold text-slate-900">
                  Lost Report Submitted: {submissionResult.item?.item_name}
                </h3>
                <p className="text-sm text-slate-600 mt-0.5">
                  Our multi-agent pipeline analyzed your report and scanned all active found items.
                </p>
              </div>
            </div>
            <button
              onClick={() => setSubmissionResult(null)}
              className="text-slate-400 hover:text-slate-600 p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="bg-white rounded-xl border border-emerald-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-slate-900">
                {submissionResult.aiWorkflow?.matchesFound > 0
                  ? `${submissionResult.aiWorkflow.matchesFound} Potential Match(es) Found!`
                  : 'No high/medium matches yet — we will notify you automatically when a match arrives.'}
              </p>
              {submissionResult.aiWorkflow?.matches?.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {submissionResult.aiWorkflow.matches.map((m) => (
                    <span
                      key={m.id}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-semibold"
                    >
                      Match #{m.id}: {m.overall_score}%
                      <StatusBadge value={m.confidence_tier} />
                    </span>
                  ))}
                </div>
              )}
            </div>
            <Link
              to="/matches"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 shrink-0"
            >
              View AI Matches <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-6 sm:p-8">
        <div className="mb-6">
          <h2 className="text-xl font-bold text-slate-900">Report a Lost Item</h2>
          <p className="text-sm text-slate-500 mt-1">
            Provide clear details and a reference photo if available. Our AI agents will immediately search found reports.
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <div className="grid sm:grid-cols-2 gap-5">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Item Name *</label>
              <input
                type="text"
                {...register('item_name')}
                placeholder="e.g., Black Dell XPS 13 Laptop"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
              {errors.item_name && <p className="mt-1 text-xs text-rose-600">{errors.item_name.message}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Category *</label>
              <select
                {...register('category')}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              >
                {ITEM_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Brand</label>
              <input
                type="text"
                {...register('brand')}
                placeholder="e.g., Dell, Apple, HydroFlask"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Primary Color</label>
              <input
                type="text"
                {...register('color')}
                placeholder="e.g., Black, Royal Blue, Silver"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-sm font-medium text-slate-700">Detailed Description *</label>
              <button
                type="button"
                onClick={handlePreviewAiAnalysis}
                disabled={analyzingText}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {analyzingText ? 'Analyzing...' : 'Auto-Extract Brand/Color with AI'}
              </button>
            </div>
            <textarea
              rows={3}
              {...register('description')}
              placeholder="Describe appearance, size, sleeve/case, and where inside the building you last had it..."
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
            {errors.description && <p className="mt-1 text-xs text-rose-600">{errors.description.message}</p>}

            {aiPreview && (
              <div className="mt-2 rounded-xl bg-indigo-50/70 border border-indigo-100 p-3 text-xs text-indigo-900">
                <span className="font-semibold">AI Extracted Keywords:</span>{' '}
                {(aiPreview.keywords || []).join(', ')}
              </div>
            )}
          </div>

          <div className="grid sm:grid-cols-3 gap-5">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Location Lost *</label>
              <input
                list="campus-locations-lost"
                {...register('lost_location')}
                placeholder="Select or type location"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
              <datalist id="campus-locations-lost">
                {CAMPUS_LOCATIONS.map((loc) => (
                  <option key={loc} value={loc} />
                ))}
              </datalist>
              {errors.lost_location && <p className="mt-1 text-xs text-rose-600">{errors.lost_location.message}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Date Lost *</label>
              <input
                type="date"
                {...register('lost_date')}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
              {errors.lost_date && <p className="mt-1 text-xs text-rose-600">{errors.lost_date.message}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Approx. Time Lost</label>
              <input
                type="time"
                {...register('lost_time')}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-5">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Additional Identifying Features
              </label>
              <input
                type="text"
                {...register('identifying_features')}
                placeholder="e.g., Blue mountain sticker, scuff on corner"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Contact Preference</label>
              <select
                {...register('contact_preference')}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              >
                <option value="in_app">In-App Notifications Only (Private)</option>
                <option value="campus_desk">Campus Lost &amp; Found Desk Handover</option>
                <option value="verified_only">Reveal Handover After Ownership Verified</option>
              </select>
            </div>
          </div>

          {/* Image Upload */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Item Photo <span className="text-slate-400 font-normal">(JPEG, PNG, WebP · max 5 MB)</span>
            </label>
            {!imagePreview ? (
              <label className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 hover:border-indigo-400 bg-slate-50/70 p-6 cursor-pointer transition">
                <Upload className="w-7 h-7 text-indigo-600 mb-2" />
                <span className="text-sm font-semibold text-slate-700">Click to upload an image</span>
                <span className="text-xs text-slate-500 mt-0.5">Optional reference photo for Gemini Vision matching</span>
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleImageChange} className="hidden" />
              </label>
            ) : (
              <div className="relative rounded-2xl border border-slate-200 p-3 bg-slate-50 flex items-center gap-4">
                <img src={imagePreview} alt="Preview" className="w-24 h-24 rounded-xl object-cover border border-slate-200" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate flex items-center gap-1.5">
                    <ImageIcon className="w-4 h-4 text-indigo-600" />
                    {imageFile?.name}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {imageFile ? `${Math.round(imageFile.size / 1024)} KB` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={clearImage}
                  className="px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-lg"
                >
                  Remove
                </button>
              </div>
            )}
            {imageError && <p className="mt-1.5 text-xs text-rose-600">{imageError}</p>}
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-sm font-semibold shadow-sm hover:opacity-95 transition disabled:opacity-60"
            >
              <Sparkles className="w-4 h-4" />
              {isSubmitting ? 'Submitting & Running AI Agents...' : 'Submit Lost Report'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
