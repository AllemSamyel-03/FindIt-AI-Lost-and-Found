const ITEM_CATEGORIES = [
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

// Campus location coordinates for spatial proximity calculation
const CAMPUS_LOCATIONS = [
  { name: 'Central Library', aliases: ['library', 'college library', 'reading room', 'study hall'], lat: 17.4452, lng: 78.3489, zone: 'Academic Core' },
  { name: 'Main Auditorium', aliases: ['auditorium', 'college auditorium', 'seminar hall', 'convocation hall'], lat: 17.4461, lng: 78.3496, zone: 'Academic Core' },
  { name: 'Student Cafeteria', aliases: ['cafeteria', 'canteen', 'food court', 'mess', 'dining hall'], lat: 17.4443, lng: 78.3508, zone: 'Student Center' },
  { name: 'Computer Laboratory', aliases: ['computer lab', 'cs lab', 'computer laboratory', 'it block', 'coding lab'], lat: 17.4458, lng: 78.3481, zone: 'Tech Wing' },
  { name: 'Lecture Hall Complex', aliases: ['lecture hall', 'classroom', 'academic block', 'room 204', 'block a', 'block b'], lat: 17.4449, lng: 78.3492, zone: 'Academic Core' },
  { name: 'Main Entrance Gate', aliases: ['main entrance', 'entrance gate', 'front gate', 'security desk', 'reception'], lat: 17.4435, lng: 78.3485, zone: 'Perimeter' },
  { name: 'Sports Complex', aliases: ['sports complex', 'gym', 'basketball court', 'ground', 'stadium'], lat: 17.4472, lng: 78.3515, zone: 'Recreation' },
  { name: 'Science Building', aliases: ['science building', 'physics lab', 'chemistry lab', 'innovation center'], lat: 17.4464, lng: 78.3477, zone: 'Tech Wing' },
  { name: 'Hostel Block', aliases: ['hostel', 'dormitory', 'residence hall', 'boys hostel', 'girls hostel'], lat: 17.4438, lng: 78.3522, zone: 'Residential' },
  { name: 'Campus Parking Lot', aliases: ['parking', 'bike stand', 'bus bay', 'shuttle stop'], lat: 17.4432, lng: 78.3495, zone: 'Perimeter' },
];

const RECOVERY_STATUSES = [
  'Reported',
  'Potential Match Found',
  'Verification Pending',
  'Verification Passed',
  'Handover Scheduled',
  'Successfully Recovered',
  'Closed',
];

const VERIFICATION_STATUSES = [
  'Pending',
  'Passed',
  'Failed',
  'Requires Manual Review',
];

module.exports = {
  ITEM_CATEGORIES,
  CAMPUS_LOCATIONS,
  RECOVERY_STATUSES,
  VERIFICATION_STATUSES,
};
