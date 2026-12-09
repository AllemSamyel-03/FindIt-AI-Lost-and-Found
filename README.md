# FindIt AI — The Lost & Found Detective

**Tagline:** *Lost something? Let AI find it.*

Built for the **PromptWars x NIAT-Aurora Hackathon**, **FindIt AI** is a full-stack, multi-agent AI-powered Lost & Found platform that connects lost-item reports with found-item submissions by analyzing images, descriptions, timestamps, and campus locations—then verifies true ownership via confidential challenge questions before coordinating a safe handover.

---

## Key Capabilities

- **Coordinated 6-Agent Backend Architecture:**
  1. **Report Understanding Agent:** Extracts item name, category, brand, color, keywords, and identifying features into structured JSON (Gemini API + deterministic NLP fallback).
  2. **Image Intelligence Agent:** Inspects uploaded images using Gemini Vision (with honest local metadata fallback when no API key is configured).
  3. **Intelligent Matching Agent:** Evaluates candidate lost/found pairs using configurable weighted scoring:
     - Image / Visual Similarity (`30%`)
     - Description NLP Similarity (`30%`)
     - Category & Item Attributes (`20%`)
     - Campus Location Proximity (`10%`)
     - Timestamp Compatibility (`10%`)
     - Only Medium (`60–79%`) and High (`80–100%`) matches are surfaced for review. Missing attributes are never treated as confirmed matches.
  4. **Ownership Verification Agent:** Generates non-disclosing questions from confidential finder clues (`private_clues`), evaluates claimant answers with deterministic checks + optional AI semantic scoring, and escalates ambiguous/uncertain answers to `Requires Manual Review`.
  5. **Notification Agent:** Dispatches deduplicated in-app alerts for new matches, pending verifications, and recovery updates.
  6. **Recovery Coordination Agent:** Manages a 7-stage recovery workflow (`Reported → Potential Match Found → Verification Pending → Verification Passed → Handover Scheduled → Successfully Recovered → Closed`) with an audit history table and dual-party or admin handover confirmation.
- **Security & Privacy:**
  - `bcryptjs` password hashing & JWT authentication.
  - Strictly private `private_clues` and `expected_answers` never exposed in public browse, match, or claimant endpoints.
  - Magic-byte + MIME + extension validation on image uploads (JPEG, PNG, WebP, max 5 MB).
  - Rate limiting on auth and verification endpoints, Helmet security headers, and role-based Admin authorization.

---

## Tech Stack

- **Frontend:** React 18, Vite, JavaScript, Tailwind CSS, React Router DOM, Axios, Lucide React, Recharts, React Hook Form, Zod
- **Backend:** Node.js, Express.js, JWT, bcryptjs, Multer, Zod, Helmet, Express Rate Limit
- **Database:** SQLite (`better-sqlite3` with WAL mode and foreign keys)
- **AI Integration:** Google Gemini API (`gemini-2.5-flash`) with automatic deterministic fallback

---

## Project Structure

```text
promptWarsXAuroraNiat/
├── backend/
│   ├── database/
│   │   ├── migrations/init.js
│   │   └── seed/seed.js
│   ├── src/
│   │   ├── agents/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── routes/
│   │   ├── services/
│   │   └── utils/
│   ├── tests/e2e_test.js
│   ├── uploads/
│   ├── package.json
│   └── server.js
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── services/
│   │   └── utils/
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── .env.example
└── README.md
```

---

## Setup & Running Locally

### 1. Environment Configuration
Copy `.env.example` to `backend/.env` (or root `.env`) and configure as needed:

```bash
cp .env.example backend/.env
```

Optional: add your `GEMINI_API_KEY` in `backend/.env` to enable live Gemini Vision and NLP enrichment. If left blank, FindIt AI runs cleanly using its deterministic fallback engine.

### 2. Install Dependencies

```bash
cd backend
npm install

cd ../frontend
npm install
```

### 3. Initialize & Seed Database

```bash
cd backend
npm run seed -- --force
```

*(Note: `server.js` also automatically runs migrations and seeds initial demo data if the database is empty.)*

### 4. Run Backend & Frontend

Terminal 1 (Backend on `http://localhost:5000`):
```bash
cd backend
npm run dev
```

Terminal 2 (Frontend on `http://localhost:5173`):
```bash
cd frontend
npm run dev
```

Open **http://localhost:5173** in your browser.

---

## Demo Login Credentials

| Role | Name | Email | Password |
| :--- | :--- | :--- | :--- |
| **Admin** | Dr. Elena Vance | `admin@finditai.edu` | `Admin@1234` |
| **Student** | Aarav Sharma | `aarav@student.edu` | `DemoUser@123` |
| **Student** | Maya Nair | `maya@student.edu` | `DemoUser@123` |
| **Student** | Rohan Verma | `rohan@student.edu` | `DemoUser@123` |

*(Quick Demo Login buttons are also available on `/login`.)*

---

## REST API Documentation

### Authentication (`/api/auth`)
- `POST /api/auth/register` — Register a new user account
- `POST /api/auth/login` — Authenticate and receive a JWT
- `GET /api/auth/me` — Get current authenticated user & summary counts
- `PUT /api/auth/me` — Update profile details

### Lost & Found Items (`/api/lost-items`, `/api/found-items`)
- `POST /api/lost-items` — Submit lost report (`multipart/form-data` with optional `image`) and trigger 6-agent orchestrator
- `GET /api/lost-items` — Search, filter, sort, and paginate lost reports
- `GET /api/lost-items/:id` — Get lost item details
- `PUT /api/lost-items/:id` — Update own lost report (or admin)
- `DELETE /api/lost-items/:id` — Delete own lost report (or admin)
- `POST /api/found-items` — Submit found report (`multipart/form-data` + `private_clues`) and trigger orchestrator
- `GET /api/found-items` — Search, filter, sort, and paginate found reports (private clues stripped)
- `GET /api/found-items/:id` — Get found item details (private clues shown only to finder/admin)
- `PUT /api/found-items/:id` — Update own found report (or admin)
- `DELETE /api/found-items/:id` — Delete own found report (or admin)

### AI Matching & Agents (`/api/matches`, `/api/ai`)
- `POST /api/matches/run` — Run Intelligent Matching Agent across open reports
- `GET /api/matches` — List high/medium potential matches with 5-dimension scores and reasons
- `GET /api/matches/:id` — Inspect match details
- `POST /api/matches/:id/reject` — Reject or mark match as incorrect
- `POST /api/ai/analyze-description` — Preview Report Understanding Agent extraction
- `POST /api/ai/analyze-image` — Run Image Intelligence Agent on an uploaded image
- `GET /api/ai/agents/status` — View status and recent execution logs of all 6 agents

### Ownership Verification (`/api/verification`)
- `POST /api/verification/:matchId/start` — Start/resume verification session for a match
- `POST /api/verification/:sessionId/answer` — Submit claimant answers for evaluation
- `GET /api/verification/:sessionId` — Get sanitized session state
- `POST /api/verification/:sessionId/review` — Admin manual review decision (`Passed` / `Failed`)

### Notifications, Recovery, Dashboard & Admin
- `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `PATCH /api/notifications/read-all`
- `GET /api/recovery`, `GET /api/recovery/:id`, `PATCH /api/recovery/:id/status`
- `GET /api/dashboard/public-summary`, `GET /api/dashboard/stats`, `GET /api/dashboard/activity`
- `GET /api/admin/overview`, `PATCH /api/admin/users/:id/role`, `PATCH /api/admin/reports/:type/:id/flag`, `POST /api/admin/matches/manual`

---

## Automated Acceptance Tests

Run the end-to-end backend test suite (tests registration, login, RBAC, image upload & static serving, AI matching, private clue isolation, verification evaluation, notifications, dual-party recovery confirmation, and persistence):

```bash
cd backend
node tests/e2e_test.js
```

---

## Known Limitations & Future Enhancements

- **No `GEMINI_API_KEY` by default:** Without an external Gemini API key configured in `.env`, the system runs on its deterministic NLP, spatial-temporal, and metadata fallback engines. Adding a valid key enables multimodal Gemini Vision inspection automatically.
- **Image visual embeddings:** Without Gemini Vision active, visual similarity relies on submitted/extracted visual metadata rather than pixel-level vector embeddings (e.g., CLIP).
- **Notifications delivery:** Notifications are currently in-app database records; email/SMS/push channels can be plugged into `NotificationAgent` later.
- **Campus coordinates:** Location proximity resolves known campus buildings from `CAMPUS_LOCATIONS` or explicit coordinates; custom unrecognized locations fall back to token similarity.
