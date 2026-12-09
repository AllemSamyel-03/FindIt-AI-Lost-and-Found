export const ITEM_CATEGORIES = [
  'Electronics',
  'ID Cards',
  'Wallets',
  'Bags',
  'Books',
  'Clothing',
  'Accessories',
  'Keys',
  'Other',
];

export const CAMPUS_LOCATIONS = [
  'Central Library',
  'Main Auditorium',
  'Student Cafeteria',
  'Computer Laboratory',
  'Lecture Hall Complex',
  'Main Entrance Gate',
  'Sports Complex',
  'Science Building',
  'Hostel Block',
  'Campus Parking Lot',
];

export const RECOVERY_STEPS = [
  'Reported',
  'Potential Match Found',
  'Verification Pending',
  'Verification Passed',
  'Handover Scheduled',
  'Successfully Recovered',
  'Closed',
];

export function resolveImageUrl(imagePath) {
  if (!imagePath) return null;
  if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) {
    return imagePath;
  }
  const base = import.meta.env.VITE_API_ORIGIN || '';
  return `${base}${imagePath.startsWith('/') ? '' : '/'}${imagePath}`;
}

export function formatDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatDateTime(dateStr) {
  if (!dateStr) return '—';
  const normalized = dateStr.includes('T') ? dateStr : `${dateStr.replace(' ', 'T')}Z`;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}
