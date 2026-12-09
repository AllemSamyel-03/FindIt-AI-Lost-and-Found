const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { getDb } = require('../../src/config/database');
const { runMigrations } = require('../migrations/init');
const config = require('../../src/config/env');

function createDemoSvgs() {
  if (!fs.existsSync(config.uploadsDir)) {
    fs.mkdirSync(config.uploadsDir, { recursive: true });
  }

  const svgs = {
    'demo-dell-laptop-lost.svg': `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="420" viewBox="0 0 600 420">
      <rect width="600" height="420" fill="#f1f5f9"/>
      <rect x="115" y="68" width="370" height="225" rx="14" fill="#1e293b" stroke="#0f172a" stroke-width="4"/>
      <rect x="132" y="85" width="336" height="190" rx="6" fill="#0f172a"/>
      <circle cx="300" cy="180" r="34" fill="#334155"/>
      <text x="300" y="186" text-anchor="middle" fill="#e2e8f0" font-family="Arial, sans-serif" font-size="16" font-weight="bold">DELL</text>
      <polygon points="85,295 515,295 545,332 55,332" fill="#334155" stroke="#1e293b" stroke-width="3"/>
      <rect x="255" y="308" width="90" height="16" rx="4" fill="#475569"/>
      <polygon points="415,105 432,128 398,128" fill="#38bdf8"/>
      <polygon points="428,112 442,128 414,128" fill="#0284c7"/>
      <text x="300" y="382" text-anchor="middle" fill="#475569" font-family="Arial, sans-serif" font-size="14">Demo Item: Black Dell XPS 13 Laptop</text>
    </svg>`,
    'demo-laptop-found.svg': `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="420" viewBox="0 0 600 420">
      <rect width="600" height="420" fill="#eef2ff"/>
      <rect x="125" y="80" width="350" height="215" rx="14" fill="#1e293b" stroke="#0f172a" stroke-width="4"/>
      <rect x="140" y="96" width="320" height="182" rx="6" fill="#111827"/>
      <circle cx="300" cy="186" r="30" fill="#334155"/>
      <text x="300" y="192" text-anchor="middle" fill="#cbd5e1" font-family="Arial, sans-serif" font-size="15" font-weight="bold">DELL</text>
      <polygon points="95,297 505,297 535,332 65,332" fill="#475569"/>
      <rect x="258" y="308" width="84" height="15" rx="4" fill="#64748b"/>
      <text x="300" y="382" text-anchor="middle" fill="#4338ca" font-family="Arial, sans-serif" font-size="14">Demo Found Item: Black Laptop (Library)</text>
    </svg>`,
    'demo-bottle-lost.svg': `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="420" viewBox="0 0 600 420">
      <rect width="600" height="420" fill="#eff6ff"/>
      <rect x="265" y="65" width="70" height="32" rx="8" fill="#1e3a8a"/>
      <rect x="250" y="95" width="100" height="24" rx="6" fill="#1d4ed8"/>
      <rect x="235" y="115" width="130" height="225" rx="22" fill="#2563eb" stroke="#1e40af" stroke-width="4"/>
      <rect x="252" y="160" width="96" height="55" rx="8" fill="#60a5fa" opacity="0.45"/>
      <text x="300" y="193" text-anchor="middle" fill="#ffffff" font-family="Arial, sans-serif" font-size="15" font-weight="bold">HYDRO</text>
      <text x="300" y="382" text-anchor="middle" fill="#1e40af" font-family="Arial, sans-serif" font-size="14">Demo Item: Blue Insulated Water Bottle</text>
    </svg>`,
    'demo-bottle-found.svg': `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="420" viewBox="0 0 600 420">
      <rect width="600" height="420" fill="#f0f9ff"/>
      <rect x="268" y="72" width="64" height="30" rx="8" fill="#1e293b"/>
      <rect x="240" y="102" width="120" height="232" rx="24" fill="#3b82f6" stroke="#1d4ed8" stroke-width="4"/>
      <rect x="256" y="165" width="88" height="46" rx="8" fill="#93c5fd" opacity="0.4"/>
      <text x="300" y="382" text-anchor="middle" fill="#0369a1" font-family="Arial, sans-serif" font-size="14">Demo Found Item: Blue Water Flask (Cafeteria)</text>
    </svg>`,
    'demo-id-card-lost.svg': `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="420" viewBox="0 0 600 420">
      <rect width="600" height="420" fill="#f8fafc"/>
      <rect x="145" y="105" width="310" height="195" rx="16" fill="#ffffff" stroke="#4f46e5" stroke-width="4"/>
      <rect x="145" y="105" width="310" height="46" rx="12" fill="#4f46e5"/>
      <text x="300" y="134" text-anchor="middle" fill="#ffffff" font-family="Arial, sans-serif" font-size="16" font-weight="bold">CAMPUS STUDENT ID</text>
      <rect x="172" y="172" width="76" height="92" rx="8" fill="#e0e7ff"/>
      <circle cx="210" cy="204" r="18" fill="#6366f1"/>
      <path d="M184 252 C184 232, 236 232, 236 252" fill="#6366f1"/>
      <rect x="268" y="182" width="155" height="14" rx="4" fill="#cbd5e1"/>
      <rect x="268" y="208" width="120" height="12" rx="4" fill="#e2e8f0"/>
      <rect x="268" y="234" width="140" height="12" rx="4" fill="#e2e8f0"/>
      <text x="300" y="382" text-anchor="middle" fill="#475569" font-family="Arial, sans-serif" font-size="14">Demo Item: Student ID Card with Lanyard</text>
    </svg>`,
    'demo-wallet-found.svg': `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="420" viewBox="0 0 600 420">
      <rect width="600" height="420" fill="#fefce8"/>
      <rect x="160" y="115" width="280" height="185" rx="18" fill="#78350f" stroke="#451a03" stroke-width="4"/>
      <rect x="172" y="128" width="256" height="159" rx="12" fill="none" stroke="#b45309" stroke-width="2" stroke-dasharray="8 6"/>
      <rect x="355" y="182" width="92" height="48" rx="10" fill="#92400e" stroke="#451a03" stroke-width="3"/>
      <circle cx="385" cy="206" r="8" fill="#fbbf24"/>
      <text x="300" y="382" text-anchor="middle" fill="#78350f" font-family="Arial, sans-serif" font-size="14">Demo Found Item: Brown Leather Wallet (Auditorium)</text>
    </svg>`,
    'demo-headphones-lost.svg': `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="420" viewBox="0 0 600 420">
      <rect width="600" height="420" fill="#f5f3ff"/>
      <path d="M195 220 C195 120, 405 120, 405 220" fill="none" stroke="#1e293b" stroke-width="22" stroke-linecap="round"/>
      <rect x="168" y="205" width="46" height="88" rx="18" fill="#334155" stroke="#0f172a" stroke-width="4"/>
      <rect x="386" y="205" width="46" height="88" rx="18" fill="#334155" stroke="#0f172a" stroke-width="4"/>
      <circle cx="191" cy="249" r="14" fill="#6366f1"/>
      <circle cx="409" cy="249" r="14" fill="#6366f1"/>
      <text x="300" y="382" text-anchor="middle" fill="#4c1d95" font-family="Arial, sans-serif" font-size="14">Demo Item: Sony Wireless Over-Ear Headphones</text>
    </svg>`,
  };

  for (const [filename, content] of Object.entries(svgs)) {
    fs.writeFileSync(path.join(config.uploadsDir, filename), content, 'utf8');
  }
}

function seedDatabase({ force = false } = {}) {
  runMigrations();
  const db = getDb();

  const existingUsers = db.prepare('SELECT COUNT(*) as count FROM users').get().count;
  if (existingUsers > 0 && !force) {
    console.log('Database already contains data. Skipping seed.');
    return;
  }

  createDemoSvgs();

  if (force) {
    db.exec(`
      DELETE FROM agent_logs;
      DELETE FROM recovery_history;
      DELETE FROM recovery_records;
      DELETE FROM notifications;
      DELETE FROM verification_sessions;
      DELETE FROM matches;
      DELETE FROM found_items;
      DELETE FROM lost_items;
      DELETE FROM users;
    `);
  }

  const passwordUser = bcrypt.hashSync('DemoUser@123', 10);
  const passwordAdmin = bcrypt.hashSync('Admin@1234', 10);

  const insertUser = db.prepare(`
    INSERT INTO users (full_name, email, password_hash, institution, student_id, role, avatar_color)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const adminId = insertUser.run(
    'Dr. Elena Vance (Campus Admin)',
    'admin@finditai.edu',
    passwordAdmin,
    'Aurora Institute of Technology',
    'ADMIN-001',
    'admin',
    '#4f46e5'
  ).lastInsertRowid;

  const aaravId = insertUser.run(
    'Aarav Sharma',
    'aarav@student.edu',
    passwordUser,
    'Aurora Institute of Technology',
    'AIT-2026-1042',
    'user',
    '#6366f1'
  ).lastInsertRowid;

  const mayaId = insertUser.run(
    'Maya Nair',
    'maya@student.edu',
    passwordUser,
    'Aurora Institute of Technology',
    'AIT-2026-2088',
    'user',
    '#7c3aed'
  ).lastInsertRowid;

  const rohanId = insertUser.run(
    'Rohan Verma',
    'rohan@student.edu',
    passwordUser,
    'Aurora Institute of Technology',
    'AIT-2026-3150',
    'user',
    '#0ea5e9'
  ).lastInsertRowid;

  const today = new Date();
  const daysAgo = (n) => {
    const d = new Date(today);
    d.setDate(d.getDate() - n);
    return d.toISOString().slice(0, 10);
  };

  const insertLost = db.prepare(`
    INSERT INTO lost_items (
      user_id, item_name, category, description, brand, color, identifying_features,
      contact_preference, image_path, image_analysis, structured_attributes,
      lost_location, lost_latitude, lost_longitude, lost_date, lost_time, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertFound = db.prepare(`
    INSERT INTO found_items (
      user_id, item_name, category, description, brand, color, visible_details,
      image_path, image_analysis, structured_attributes,
      found_location, found_latitude, found_longitude, found_date, found_time, private_clues, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  // 1. Black Dell laptop lost in college library
  const lostLaptopId = insertLost.run(
    aaravId,
    'Black Dell XPS 13 Laptop',
    'Electronics',
    'Black Dell XPS 13-inch laptop left inside a dark sleeve near the second-floor quiet reading tables in the college library.',
    'Dell',
    'Black',
    'Matte black finish, tiny scuff on bottom-left corner, blue mountain sticker on lid',
    'in_app',
    '/uploads/demo-dell-laptop-lost.svg',
    JSON.stringify({
      detected_objects: ['laptop', 'ultrabook', 'computer'],
      category_guess: 'Electronics',
      dominant_colors: ['black', 'dark gray'],
      recognizable_brand: 'Dell',
      visual_tags: ['matte black lid', 'dell logo', 'sticker on top right'],
      concise_description: 'Black Dell laptop photographed open with dark chassis and a small decal on the lid.',
    }),
    JSON.stringify({
      item_name: 'Black Dell XPS 13 Laptop',
      category: 'Electronics',
      brand: 'Dell',
      color: 'Black',
      identifying_features: ['matte black finish', 'blue mountain sticker', 'bottom-left scuff'],
      keywords: ['black', 'dell', 'xps', 'laptop', 'library', 'sticker'],
    }),
    'Central Library',
    17.4452,
    78.3489,
    daysAgo(2),
    '14:30',
    'matched'
  ).lastInsertRowid;

  // 2. Black laptop found in college library
  const foundLaptopId = insertFound.run(
    mayaId,
    'Black Dell Laptop',
    'Electronics',
    'Found a black Dell laptop plugged in at a study desk on the 2nd floor of the college library after closing announcements.',
    'Dell',
    'Black',
    'Dark matte chassis, 13-inch screen, charger not attached',
    '/uploads/demo-laptop-found.svg',
    JSON.stringify({
      detected_objects: ['laptop', 'notebook computer'],
      category_guess: 'Electronics',
      dominant_colors: ['black', 'charcoal'],
      recognizable_brand: 'Dell',
      visual_tags: ['black aluminum body', 'dell emblem', 'compact 13 inch'],
      concise_description: 'Black Dell 13-inch laptop resting on a desk in the college library.',
    }),
    JSON.stringify({
      item_name: 'Black Dell Laptop',
      category: 'Electronics',
      brand: 'Dell',
      color: 'Black',
      identifying_features: ['13-inch', 'dark matte chassis'],
      keywords: ['black', 'dell', 'laptop', 'library', 'study desk'],
    }),
    'Central Library',
    17.4452,
    78.3489,
    daysAgo(2),
    '17:15',
    'A blue mountain sticker is attached to the top right corner of the lid, and the lockscreen wallpaper shows a golden retriever.',
    'matched'
  ).lastInsertRowid;

  // 3. Blue water bottle lost in classroom
  const lostBottleId = insertLost.run(
    rohanId,
    'Blue Insulated Water Bottle',
    'Accessories',
    'Royal blue stainless steel insulated water bottle (750ml) forgotten under a desk in Lecture Hall Complex Room 204.',
    'HydroFlask',
    'Blue',
    'Black screw-top loop cap, slight dent near base',
    'in_app',
    '/uploads/demo-bottle-lost.svg',
    JSON.stringify({
      detected_objects: ['water bottle', 'insulated flask'],
      category_guess: 'Accessories',
      dominant_colors: ['blue', 'navy'],
      recognizable_brand: 'HydroFlask',
      visual_tags: ['cylindrical bottle', 'black loop lid', 'matte blue coating'],
      concise_description: 'Royal blue insulated stainless steel water bottle with a dark cap.',
    }),
    JSON.stringify({
      item_name: 'Blue Insulated Water Bottle',
      category: 'Accessories',
      brand: 'HydroFlask',
      color: 'Blue',
      identifying_features: ['750ml', 'black screw-top cap', 'dent near base'],
      keywords: ['blue', 'water bottle', 'hydroflask', 'classroom', 'insulated'],
    }),
    'Lecture Hall Complex',
    17.4449,
    78.3492,
    daysAgo(3),
    '11:00',
    'matched'
  ).lastInsertRowid;

  // 4. Blue water bottle found near cafeteria
  const foundBottleId = insertFound.run(
    aaravId,
    'Blue Water Flask',
    'Accessories',
    'Found a blue insulated metal water bottle left on an outdoor bench right outside the Student Cafeteria.',
    'HydroFlask',
    'Blue',
    'Medium-sized blue flask with black cap',
    '/uploads/demo-bottle-found.svg',
    JSON.stringify({
      detected_objects: ['water bottle', 'metal flask'],
      category_guess: 'Accessories',
      dominant_colors: ['blue'],
      recognizable_brand: null,
      visual_tags: ['blue cylindrical flask', 'black cap'],
      concise_description: 'Blue insulated water flask photographed on a light surface.',
    }),
    JSON.stringify({
      item_name: 'Blue Water Flask',
      category: 'Accessories',
      brand: 'HydroFlask',
      color: 'Blue',
      identifying_features: ['metal flask', 'black cap'],
      keywords: ['blue', 'water', 'flask', 'bottle', 'cafeteria'],
    }),
    'Student Cafeteria',
    17.4443,
    78.3508,
    daysAgo(3),
    '13:20',
    'Has a small dent on the bottom rim and initials R.V. written underneath in black marker.',
    'matched'
  ).lastInsertRowid;

  // 5. Student ID card lost near main entrance
  const lostIdCardId = insertLost.run(
    mayaId,
    'Aurora Student ID Card',
    'ID Cards',
    'Plastic campus student ID card attached to an indigo lanyard, dropped near the Main Entrance Gate turnstile.',
    'Aurora Institute',
    'White',
    'Indigo woven lanyard with silver swivel clip',
    'in_app',
    '/uploads/demo-id-card-lost.svg',
    JSON.stringify({
      detected_objects: ['id card', 'badge'],
      category_guess: 'ID Cards',
      dominant_colors: ['white', 'indigo'],
      recognizable_brand: 'Aurora Institute',
      visual_tags: ['rectangular plastic card', 'indigo header'],
      concise_description: 'Student identification card with indigo header bar and photo slot.',
    }),
    JSON.stringify({
      item_name: 'Aurora Student ID Card',
      category: 'ID Cards',
      brand: 'Aurora Institute',
      color: 'White',
      identifying_features: ['indigo lanyard', 'silver clip'],
      keywords: ['student', 'id card', 'lanyard', 'main entrance'],
    }),
    'Main Entrance Gate',
    17.4435,
    78.3485,
    daysAgo(1),
    '09:15',
    'open'
  ).lastInsertRowid;

  // 6. Wallet found in college auditorium
  const foundWalletId = insertFound.run(
    rohanId,
    'Brown Leather Bifold Wallet',
    'Wallets',
    'Classic brown stitched leather bifold wallet found under Row G seats after the morning seminar in the Main Auditorium.',
    'Fossil',
    'Brown',
    'Stitched leather exterior, snap coin pocket',
    '/uploads/demo-wallet-found.svg',
    JSON.stringify({
      detected_objects: ['wallet', 'leather bifold'],
      category_guess: 'Wallets',
      dominant_colors: ['brown', 'tan'],
      recognizable_brand: 'Fossil',
      visual_tags: ['stitched leather', 'bifold design'],
      concise_description: 'Brown stitched leather bifold wallet.',
    }),
    JSON.stringify({
      item_name: 'Brown Leather Bifold Wallet',
      category: 'Wallets',
      brand: 'Fossil',
      color: 'Brown',
      identifying_features: ['stitched leather', 'snap pocket'],
      keywords: ['brown', 'leather', 'wallet', 'auditorium', 'fossil'],
    }),
    'Main Auditorium',
    17.4461,
    78.3496,
    daysAgo(1),
    '12:40',
    'Contains a library pass ending in 4419 and a folded metro transit card inside the inner sleeve.',
    'available'
  ).lastInsertRowid;

  // 7. Headphones lost in computer laboratory
  const lostHeadphonesId = insertLost.run(
    aaravId,
    'Sony WH-1000XM5 Wireless Headphones',
    'Electronics',
    'Matte black over-ear wireless noise-canceling headphones left on workstation #14 in the Computer Laboratory.',
    'Sony',
    'Black',
    'Minimalist matte black earcups, faint silver Sony logo on hinge',
    'in_app',
    '/uploads/demo-headphones-lost.svg',
    JSON.stringify({
      detected_objects: ['headphones', 'wireless headset'],
      category_guess: 'Electronics',
      dominant_colors: ['black', 'indigo'],
      recognizable_brand: 'Sony',
      visual_tags: ['over-ear cushions', 'matte headband'],
      concise_description: 'Black over-ear wireless headphones.',
    }),
    JSON.stringify({
      item_name: 'Sony WH-1000XM5 Wireless Headphones',
      category: 'Electronics',
      brand: 'Sony',
      color: 'Black',
      identifying_features: ['noise-canceling', 'workstation 14'],
      keywords: ['sony', 'headphones', 'wireless', 'computer lab', 'black'],
    }),
    'Computer Laboratory',
    17.4458,
    78.3481,
    daysAgo(4),
    '16:00',
    'open'
  ).lastInsertRowid;

  // Also add one already recovered item pair so Dashboard & Recovery show rich history
  const recoveredLostId = insertLost.run(
    mayaId,
    'Casio Scientific Calculator fx-991EX',
    'Electronics',
    'Black and silver Casio ClassWiz scientific calculator left in Science Building Lab 3.',
    'Casio',
    'Black',
    'Slide-on protective cover',
    'in_app',
    null,
    null,
    JSON.stringify({
      item_name: 'Casio Scientific Calculator',
      category: 'Electronics',
      brand: 'Casio',
      color: 'Black',
      identifying_features: ['fx-991EX', 'slide-on cover'],
      keywords: ['casio', 'calculator', 'science building'],
    }),
    'Science Building',
    17.4464,
    78.3477,
    daysAgo(6),
    '15:00',
    'recovered'
  ).lastInsertRowid;

  const recoveredFoundId = insertFound.run(
    rohanId,
    'Casio ClassWiz Scientific Calculator',
    'Electronics',
    'Found a Casio fx-991EX scientific calculator on bench 2 in the Science Building.',
    'Casio',
    'Black',
    'Protective slide case attached',
    null,
    null,
    JSON.stringify({
      item_name: 'Casio ClassWiz Calculator',
      category: 'Electronics',
      brand: 'Casio',
      color: 'Black',
      identifying_features: ['fx-991EX'],
      keywords: ['casio', 'calculator', 'science building'],
    }),
    'Science Building',
    17.4464,
    78.3477,
    daysAgo(6),
    '16:10',
    'Yellow sticky note inside the slide cover with formula reminders.',
    'recovered'
  ).lastInsertRowid;

  // Seed Matches
  const insertMatch = db.prepare(`
    INSERT INTO matches (
      lost_item_id, found_item_id, image_score, description_score, attribute_score,
      location_score, time_score, overall_score, confidence_tier, match_reasons, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const laptopMatchId = insertMatch.run(
    lostLaptopId,
    foundLaptopId,
    90,
    88,
    98,
    98,
    98,
    93,
    'high',
    JSON.stringify([
      'Similar object appearance & visual characteristics',
      'Same brand (Dell) and matching color (Black)',
      'Same campus location (Central Library)',
      'Found within hours of being lost',
    ]),
    'pending'
  ).lastInsertRowid;

  const bottleMatchId = insertMatch.run(
    lostBottleId,
    foundBottleId,
    84,
    76,
    94,
    82,
    98,
    85,
    'high',
    JSON.stringify([
      'Similar object appearance & visual characteristics',
      'Same brand (HydroFlask) and color (Blue)',
      'Nearby campus locations (~190m apart)',
      'Compatible same-day / 24h timeline',
    ]),
    'verification_in_progress'
  ).lastInsertRowid;

  const calcMatchId = insertMatch.run(
    recoveredLostId,
    recoveredFoundId,
    0,
    86,
    96,
    98,
    98,
    92,
    'high',
    JSON.stringify([
      'Same brand (Casio) and model reference (fx-991EX)',
      'Same campus location (Science Building)',
      'Found within hours of being lost',
    ]),
    'recovered'
  ).lastInsertRowid;

  // Seed verification session for the bottle match
  db.prepare(`
    INSERT INTO verification_sessions (match_id, claimant_id, questions, expected_answers, answers, evaluation_details, result, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    bottleMatchId,
    rohanId,
    JSON.stringify([
      { id: 'q1', prompt: 'Are there any marks, dents, or writings on the bottom or rim of the bottle?' },
      { id: 'q2', prompt: 'What initials or personal identifier, if any, did you mark on the bottle?' },
    ]),
    JSON.stringify([
      { id: 'q1', clue: 'small dent on the bottom rim', keywords: ['dent', 'bottom', 'rim'] },
      { id: 'q2', clue: 'initials R.V. written underneath in black marker', keywords: ['r.v', 'rv', 'initials', 'marker', 'underneath'] },
    ]),
    null,
    null,
    null,
    'Pending'
  );

  // Seed recovery records & history
  const insertRecovery = db.prepare(`
    INSERT INTO recovery_records (match_id, lost_item_id, found_item_id, status, handover_notes, handover_location, owner_confirmed, finder_confirmed)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const rec1Id = insertRecovery.run(
    laptopMatchId,
    lostLaptopId,
    foundLaptopId,
    'Potential Match Found',
    'High-confidence AI match detected in Central Library. Ready for ownership verification.',
    'Central Library Help Desk',
    0,
    0
  ).lastInsertRowid;

  const rec2Id = insertRecovery.run(
    bottleMatchId,
    lostBottleId,
    foundBottleId,
    'Verification Pending',
    'Ownership verification questions generated from confidential finder clues.',
    'Student Center Lost & Found Desk',
    0,
    0
  ).lastInsertRowid;

  const rec3Id = insertRecovery.run(
    calcMatchId,
    recoveredLostId,
    recoveredFoundId,
    'Successfully Recovered',
    'Ownership verified and calculator returned to Maya Nair at Science Building Desk.',
    'Science Building Room 101',
    1,
    1
  ).lastInsertRowid;

  const insertHistory = db.prepare(`
    INSERT INTO recovery_history (recovery_id, previous_status, new_status, changed_by, notes)
    VALUES (?, ?, ?, ?, ?)
  `);

  insertHistory.run(rec1Id, 'Reported', 'Potential Match Found', adminId, 'Intelligent Matching Agent detected 93% match.');
  insertHistory.run(rec2Id, 'Reported', 'Potential Match Found', adminId, 'Intelligent Matching Agent detected 85% match.');
  insertHistory.run(rec2Id, 'Potential Match Found', 'Verification Pending', rohanId, 'Claimant started ownership verification session.');
  insertHistory.run(rec3Id, 'Reported', 'Potential Match Found', adminId, 'Match detected in Science Building.');
  insertHistory.run(rec3Id, 'Potential Match Found', 'Verification Passed', mayaId, 'Owner verified yellow sticky note clue.');
  insertHistory.run(rec3Id, 'Verification Passed', 'Successfully Recovered', rohanId, 'Handover confirmed by both parties.');

  // Seed notifications
  const insertNotif = db.prepare(`
    INSERT INTO notifications (user_id, title, message, type, is_read, related_match_id)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  insertNotif.run(
    aaravId,
    'High-Confidence AI Match Found (93%)',
    'A black Dell laptop found in Central Library closely matches your lost Black Dell XPS 13 Laptop. Start ownership verification to claim it.',
    'match',
    0,
    laptopMatchId
  );
  insertNotif.run(
    mayaId,
    'Potential Owner Identified',
    'Your found report for "Black Dell Laptop" matched a lost report (93% confidence).',
    'match',
    0,
    laptopMatchId
  );
  insertNotif.run(
    rohanId,
    'Ownership Verification Pending',
    'Please answer the 2 verification questions for your Blue Insulated Water Bottle match (85% confidence).',
    'verification',
    0,
    bottleMatchId
  );
  insertNotif.run(
    mayaId,
    'Item Successfully Recovered',
    'Your Casio Scientific Calculator fx-991EX has been marked as Successfully Recovered.',
    'recovery',
    1,
    calcMatchId
  );

  // Seed initial agent logs
  const insertLog = db.prepare(`
    INSERT INTO agent_logs (agent_name, task, input_summary, output_summary, execution_status, duration_ms)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  insertLog.run('Report Understanding Agent', 'Extract structured attributes', 'Black Dell XPS 13 Laptop', 'Extracted category=Electronics, brand=Dell, color=Black', 'success', 14);
  insertLog.run('Image Intelligence Agent', 'Analyze uploaded visual', 'demo-dell-laptop-lost.svg', 'Detected laptop, Dell emblem, black chassis', 'success', 22);
  insertLog.run('Intelligent Matching Agent', 'Compare lost & found pool', 'Lost #1 vs Found #1', '93% match (high confidence)', 'success', 19);
  insertLog.run('Ownership Verification Agent', 'Generate verification questions', 'Match #2 private clues', 'Created 2 non-leading questions', 'success', 11);
  insertLog.run('Notification Agent', 'Dispatch match alerts', 'Match #1 & #2', 'Sent 3 deduplicated notifications', 'success', 8);
  insertLog.run('Recovery Coordination Agent', 'Update recovery timeline', 'Match #3 handover', 'Status transitioned to Successfully Recovered', 'success', 9);

  console.log('Seeded FindIt AI demo database with users, items, matches, verification, recovery records, and agent logs.');
}

if (require.main === module) {
  seedDatabase({ force: process.argv.includes('--force') });
}

module.exports = { seedDatabase };
