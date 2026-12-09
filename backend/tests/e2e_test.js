const assert = require('assert');
const fs = require('fs');
const path = require('path');

// Use a dedicated test SQLite DB so demo DB stays clean
const testDbPath = path.resolve(__dirname, '../database/test_e2e.db');
if (fs.existsSync(testDbPath)) fs.unlinkSync(testDbPath);
process.env.DB_PATH = testDbPath;
process.env.PORT = '5099';

const app = require('../server');
const { closeDb } = require('../src/config/database');

async function runTests() {
  const server = await new Promise((resolve) => {
    const s = app.listen(5099, () => resolve(s));
  });

  const base = 'http://localhost:5099/api';
  const uploadedFilesToClean = [];
  console.log('Running FindIt AI E2E Acceptance Tests against', base);

  try {
    // 1. Health check
    const health = await fetch(`${base}/health`).then((r) => r.json());
    assert.strictEqual(health.success, true);

    // 2. Register two users (Owner & Finder)
    const ownerEmail = `owner_${Date.now()}@student.edu`;
    const finderEmail = `finder_${Date.now()}@student.edu`;

    const regOwner = await fetch(`${base}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        full_name: 'Test Owner',
        email: ownerEmail,
        password: 'Password123!',
        institution: 'Aurora Institute',
        student_id: 'AIT-9001',
      }),
    }).then((r) => r.json());
    assert.strictEqual(regOwner.success, true, 'Owner registration failed');
    const ownerToken = regOwner.data.token;

    const regFinder = await fetch(`${base}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        full_name: 'Test Finder',
        email: finderEmail,
        password: 'Password123!',
        institution: 'Aurora Institute',
      }),
    }).then((r) => r.json());
    assert.strictEqual(regFinder.success, true, 'Finder registration failed');
    const finderToken = regFinder.data.token;

    // 3. Login as Seeded Admin
    const loginAdmin = await fetch(`${base}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'admin@finditai.edu',
        password: 'Admin@1234',
      }),
    }).then((r) => r.json());
    assert.strictEqual(loginAdmin.success, true, 'Admin login failed');
    const adminToken = loginAdmin.data.token;

    // 4. Verify Admin route protection (ordinary user gets 403)
    const userAdminRes = await fetch(`${base}/admin/overview`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    assert.strictEqual(userAdminRes.status, 403, 'Non-admin must receive 403 on admin routes');

    const realAdminRes = await fetch(`${base}/admin/overview`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    }).then((r) => r.json());
    assert.strictEqual(realAdminRes.success, true);

    // 5. Submit Lost Item with valid minimal JPEG image
    // Minimal 1x1 JPEG bytes
    const minimalJpeg = Buffer.from([
      0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
      0x01, 0x01, 0x00, 0x48, 0x00, 0x48, 0x00, 0x00, 0xff, 0xdb, 0x00, 0x43,
      0x00, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xd9,
    ]);

    const lostForm = new FormData();
    lostForm.append('item_name', 'Silver MacBook Air M2');
    lostForm.append('category', 'Electronics');
    lostForm.append('description', 'Silver Apple MacBook Air 13 inch lost on 3rd floor desk in Central Library');
    lostForm.append('brand', 'Apple');
    lostForm.append('color', 'Silver');
    lostForm.append('lost_location', 'Central Library');
    lostForm.append('lost_date', new Date().toISOString().slice(0, 10));
    lostForm.append('lost_time', '10:30');
    lostForm.append('image', new Blob([minimalJpeg], { type: 'image/jpeg' }), 'macbook.jpg');

    const lostCreated = await fetch(`${base}/lost-items`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${ownerToken}` },
      body: lostForm,
    }).then((r) => r.json());
    assert.strictEqual(lostCreated.success, true, 'Create lost item failed');
    assert.ok(lostCreated.data.item.image_path.startsWith('/uploads/'), 'Image path not stored');
    uploadedFilesToClean.push(path.resolve(__dirname, '../uploads', path.basename(lostCreated.data.item.image_path)));

    // Verify uploaded image is served via static /uploads route
    const imgRes = await fetch(`http://localhost:5099${lostCreated.data.item.image_path}`);
    assert.strictEqual(imgRes.status, 200, 'Uploaded image not served');

    // 6. Submit matching Found Item with private clue
    const foundForm = new FormData();
    foundForm.append('item_name', 'Silver Apple MacBook Air');
    foundForm.append('category', 'Electronics');
    foundForm.append('description', 'Found a silver Apple MacBook laptop near 3rd floor reading table in Central Library');
    foundForm.append('brand', 'Apple');
    foundForm.append('color', 'Silver');
    foundForm.append('found_location', 'Central Library');
    foundForm.append('found_date', new Date().toISOString().slice(0, 10));
    foundForm.append('found_time', '11:45');
    foundForm.append('private_clues', 'Has a neon green dinosaur sticker under the trackpad');
    foundForm.append('image', new Blob([minimalJpeg], { type: 'image/jpeg' }), 'found_mac.jpg');

    const foundCreated = await fetch(`${base}/found-items`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${finderToken}` },
      body: foundForm,
    }).then((r) => r.json());
    assert.strictEqual(foundCreated.success, true, 'Create found item failed');
    uploadedFilesToClean.push(path.resolve(__dirname, '../uploads', path.basename(foundCreated.data.item.image_path)));
    assert.ok(foundCreated.data.aiWorkflow.matchesFound >= 1, 'Expected AI matching to find the new MacBook pair');

    const newMatchId = foundCreated.data.aiWorkflow.matches[0].id;

    // 7. Verify private clues are NEVER exposed in public browse or match details
    const publicFoundList = await fetch(`${base}/found-items`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    }).then((r) => r.json());
    const foundPublic = publicFoundList.data.items.find((i) => i.id === foundCreated.data.item.id);
    assert.strictEqual(foundPublic.private_clues, undefined, 'SECURITY VIOLATION: private_clues leaked in list');

    const matchDetail = await fetch(`${base}/matches/${newMatchId}`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    }).then((r) => r.json());
    assert.strictEqual(matchDetail.data.match.found_item.private_clues, undefined, 'SECURITY VIOLATION: private_clues leaked in match');

    // 8. Ownership Verification flow
    const startVer = await fetch(`${base}/verification/${newMatchId}/start`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${ownerToken}` },
    }).then((r) => r.json());
    assert.strictEqual(startVer.success, true);
    assert.strictEqual(startVer.data.session.expected_answers, undefined, 'SECURITY VIOLATION: expected_answers exposed');

    const sessionId = startVer.data.session.id;
    const questions = startVer.data.session.questions;

    // Answer correctly
    const ansPayload = questions.map((q) => ({
      id: q.id,
      answer: 'It has a neon green dinosaur sticker underneath near the trackpad',
    }));
    const evalRes = await fetch(`${base}/verification/${sessionId}/answer`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({ answers: ansPayload }),
    }).then((r) => r.json());
    assert.strictEqual(evalRes.success, true);
    assert.strictEqual(evalRes.data.status, 'Passed', 'Expected verification to pass with accurate clue');

    // 9. Notifications check
    const notifs = await fetch(`${base}/notifications`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    }).then((r) => r.json());
    assert.ok(notifs.data.notifications.length >= 1, 'Expected notification for new match');
    await fetch(`${base}/notifications/${notifs.data.notifications[0].id}/read`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${ownerToken}` },
    });

    // 10. Recovery dual-party confirmation check
    const recList = await fetch(`${base}/recovery`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    }).then((r) => r.json());
    const rec = recList.data.recoveries.find((r) => r.match_id === newMatchId);
    assert.ok(rec, 'Expected recovery record');
    assert.strictEqual(rec.status, 'Verification Passed');

    // Owner confirms first -> should await finder confirmation
    const ownerConf = await fetch(`${base}/recovery/${rec.id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({ status: 'Successfully Recovered', confirm_party: 'owner' }),
    }).then((r) => r.json());
    assert.strictEqual(ownerConf.data.awaitingCounterpartConfirmation, true);
    assert.notStrictEqual(ownerConf.data.recovery.status, 'Successfully Recovered');

    // Finder confirms second -> now transitions to Successfully Recovered!
    const finderConf = await fetch(`${base}/recovery/${rec.id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${finderToken}`,
      },
      body: JSON.stringify({ status: 'Successfully Recovered', confirm_party: 'finder' }),
    }).then((r) => r.json());
    assert.strictEqual(finderConf.data.recovery.status, 'Successfully Recovered');

    // 11. Dashboard & AI Agents status check
    const dash = await fetch(`${base}/dashboard/stats`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    }).then((r) => r.json());
    assert.ok(dash.data.stats.totalLost >= 5);
    assert.ok(dash.data.stats.recoveredItems >= 2);

    const agents = await fetch(`${base}/ai/agents/status`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    }).then((r) => r.json());
    assert.strictEqual(agents.data.agents.length, 6);

    console.log('ALL E2E ACCEPTANCE TESTS PASSED SUCCESSFULLY!');
  } finally {
    server.close();
    closeDb();
    if (fs.existsSync(testDbPath)) fs.unlinkSync(testDbPath);
    for (const f of uploadedFilesToClean) {
      if (fs.existsSync(f)) fs.unlinkSync(f);
    }
  }
}

runTests().catch((err) => {
  console.error('E2E TEST FAILED:', err);
  process.exit(1);
});
