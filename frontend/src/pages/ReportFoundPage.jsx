import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Upload, Lock, Sparkles, CheckCircle2, ArrowRight, Image as ImageIcon, X } from 'lucide-react';
import api, { getApiErrorMessage } from '../services/api';
import { ITEM_CATEGORIES, CAMPUS_LOCATIONS } from '../utils/constants';
import { useToast } from '../components/ToastProvider';

const foundFormSchema = z.object({
  item_name: z.string().trim().min(2, 'Item name is required'),
  category: z.enum(ITEM_CATEGORIES),
  description: z.string().trim().min(10, 'Description must be at least 10 characters'),
  brand: z.string().trim().optional(),
  color: z.string().trim().optional(),
  found_date: z.string().min(1, 'Date found is required'),
  found_time: z.string().optional(),
  found_location: z.string().trim().min(2, 'Found location is required'),
  visible_details: z.string().trim().optional(),
  private_clues: z
    .string()
    .trim()
    .min(5, 'Please provide a confidential clue so the true owner can be verified'),
  status: z.enum(['available', 'with_campus_security']).default('available'),
});

export default function ReportFoundPage() {
  const { showToast } = useToast();
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [imageError, setImageError] = useState('');
  const [submissionResult, setSubmissionResult] = useState(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(foundFormSchema),
    defaultValues: {
      category: 'Electronics',
      found_date: new Date().toISOString().slice(0, 10),
      status: 'available',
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

      const res = await api.post('/found-items', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      setSubmissionResult(res.data.data);
      showToast('Found item submitted! AI matching workflow triggered.', 'success');
      reset({
        category: 'Electronics',
        found_date: new Date().toISOString().slice(0, 10),
        status: 'available',
      });
      clearImage();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Failed to submit found report.'), 'error');
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {submissionResult && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5 space-y-3">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <h3 className="font-bold text-slate-900">
                  Found Report Saved: {submissionResult.item?.item_name}
                </h3>
                <p className="text-sm text-slate-600 mt-0.5">
                  Private ownership clues are stored securely and hidden from public listings.{' '}
                  {submissionResult.aiWorkflow?.matchesFound > 0
                    ? `AI detected ${submissionResult.aiWorkflow.matchesFound} matching lost report(s)!`
                    : 'No immediate matches yet; AI will monitor new lost reports.'}
                </p>
              </div>
            </div>
            <button onClick={() => setSubmissionResult(null)} className="text-slate-400 hover:text-slate-600 p-1">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex justify-end">
            <Link
              to="/matches"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700"
            >
              Inspect AI Matches <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-6 sm:p-8">
        <div className="mb-6">
          <h2 className="text-xl font-bold text-slate-900">Report a Found Item</h2>
          <p className="text-sm text-slate-500 mt-1">
            Help return a found belonging to its rightful owner using FindIt AI&apos;s privacy-preserving verification.
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <div className="grid sm:grid-cols-2 gap-5">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Item Name *</label>
              <input
                type="text"
                {...register('item_name')}
                placeholder="e.g., Brown Leather Wallet"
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
                placeholder="e.g., Fossil, Dell, Sony"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Color</label>
              <input
                type="text"
                {...register('color')}
                placeholder="e.g., Brown, Black, Blue"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Public Description *</label>
            <textarea
              rows={3}
              {...register('description')}
              placeholder="Describe general appearance and where you found it (do NOT put confidential clues here)..."
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
            {errors.description && <p className="mt-1 text-xs text-rose-600">{errors.description.message}</p>}
          </div>

          <div className="grid sm:grid-cols-3 gap-5">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Location Found *</label>
              <input
                list="campus-locations-found"
                {...register('found_location')}
                placeholder="Select or type location"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
              <datalist id="campus-locations-found">
                {CAMPUS_LOCATIONS.map((loc) => (
                  <option key={loc} value={loc} />
                ))}
              </datalist>
              {errors.found_location && <p className="mt-1 text-xs text-rose-600">{errors.found_location.message}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Date Found *</label>
              <input
                type="date"
                {...register('found_date')}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
              {errors.found_date && <p className="mt-1 text-xs text-rose-600">{errors.found_date.message}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Approx. Time Found</label>
              <input
                type="time"
                {...register('found_time')}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-5">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Additional Visible Details</label>
              <input
                type="text"
                {...register('visible_details')}
                placeholder="e.g., Stitched exterior, slight wear"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Current Item Status</label>
              <select
                {...register('status')}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              >
                <option value="available">Held by Finder (Available for Verified Claim)</option>
                <option value="with_campus_security">Turned in to Campus Security Desk</option>
              </select>
            </div>
          </div>

          {/* Private Ownership Clues */}
          <div className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-5">
            <div className="flex items-start gap-3 mb-3">
              <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                <Lock className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Private Ownership Clues * <span className="text-indigo-600">(Strictly Confidential)</span>
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Never displayed publicly. Used exclusively by the Ownership Verification Agent to verify the real owner
                  (e.g., a hidden sticker, serial digits, scratch, or contents inside).
                </p>
              </div>
            </div>
            <textarea
              rows={2}
              {...register('private_clues')}
              placeholder="e.g., Has a blue mountain sticker on the lid and a golden retriever lockscreen wallpaper."
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-indigo-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
            {errors.private_clues && <p className="mt-1 text-xs text-rose-600">{errors.private_clues.message}</p>}
          </div>

          {/* Image Upload */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Item Photo <span className="text-slate-400 font-normal">(JPEG, PNG, WebP · max 5 MB)</span>
            </label>
            {!imagePreview ? (
              <label className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 hover:border-indigo-400 bg-slate-50/70 p-6 cursor-pointer transition">
                <Upload className="w-7 h-7 text-indigo-600 mb-2" />
                <span className="text-sm font-semibold text-slate-700">Click to upload photo of found item</span>
                <span className="text-xs text-slate-500 mt-0.5">Avoid photographing sensitive ID numbers or hidden clues</span>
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
              {isSubmitting ? 'Submitting & Running AI Matching...' : 'Submit Found Report'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
