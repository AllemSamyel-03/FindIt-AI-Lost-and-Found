import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  Search,
  ShieldCheck,
  Bell,
  Camera,
  Cpu,
  Route,
  ArrowRight,
  CheckCircle2,
  MapPin,
  Lock,
  Layers,
} from 'lucide-react';
import BrandLogo from '../components/BrandLogo';
import api from '../services/api';
import { resolveImageUrl } from '../utils/constants';
import { useAuth } from '../context/AuthContext';

export default function LandingPage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState(null);

  useEffect(() => {
    api
      .get('/dashboard/public-summary')
      .then((res) => setSummary(res.data?.data))
      .catch(() => {});
  }, []);

  const stats = summary?.stats || { totalLost: 0, totalFound: 0, totalMatches: 0, totalRecovered: 0 };
  const recentRecovered = summary?.recentRecovered || [];

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Navbar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/">
            <BrandLogo />
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-600">
            <a href="#how-it-works" className="hover:text-indigo-600 transition">
              How It Works
            </a>
            <a href="#features" className="hover:text-indigo-600 transition">
              Multi-Agent AI
            </a>
            <a href="#recovered" className="hover:text-indigo-600 transition">
              Recovered Items
            </a>
            <Link to="/browse" className="hover:text-indigo-600 transition">
              Browse Directory
            </Link>
          </nav>

          <div className="flex items-center gap-3">
            {user ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 transition shadow-sm"
              >
                Open Dashboard
                <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-100 transition"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 transition shadow-sm"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-slate-50 via-white to-white pt-14 pb-20 sm:pt-20 sm:pb-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-100 text-indigo-700 text-xs font-semibold">
                <Sparkles className="w-3.5 h-3.5" />
                6-Agent Autonomous Lost &amp; Found Detective
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-extrabold tracking-tight text-slate-900 leading-[1.1]">
                Lost something?{' '}
                <span className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">
                  Let AI find it.
                </span>
              </h1>

              <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                FindIt AI connects campus lost-item reports with found submissions by analyzing photos,
                descriptions, timestamps, and locations—then verifies true ownership through confidential
                challenge questions before coordinating a safe handover.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <Link
                  to={user ? '/report-lost' : '/register'}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white font-semibold text-sm shadow-md shadow-indigo-500/20 hover:opacity-95 transition"
                >
                  Report Lost Item
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to={user ? '/report-found' : '/login'}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white border border-slate-300 text-slate-800 font-semibold text-sm hover:bg-slate-50 transition"
                >
                  Report Found Item
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-6 pt-3 text-xs font-medium text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="w-4 h-4 text-indigo-600" />
                  Private clues never exposed publicly
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  Deterministic + Gemini verification
                </span>
              </div>
            </div>

            {/* Hero Visual Card */}
            <div className="lg:col-span-6">
              <div className="rounded-2xl border border-slate-200 bg-white shadow-xl shadow-slate-200/60 p-6 space-y-5">
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                      <Cpu className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-900">AI Match Detection Preview</p>
                      <p className="text-xs text-slate-500">Sample Campus Match Pipeline</p>
                    </div>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold">
                    93% Match
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                      Lost Report
                    </span>
                    <p className="mt-2 font-semibold text-sm text-slate-900">Black Dell XPS 13 Laptop</p>
                    <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" /> Central Library
                    </p>
                  </div>
                  <div className="rounded-xl bg-indigo-50/40 border border-indigo-200/80 p-3.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-sky-700 bg-sky-50 px-2 py-0.5 rounded">
                      Found Report
                    </span>
                    <p className="mt-2 font-semibold text-sm text-slate-900">Black Dell Laptop</p>
                    <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" /> Central Library (2nd Fl)
                    </p>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {[
                    { label: 'Visual & Image Similarity (30%)', val: 90 },
                    { label: 'Description & Attributes (50%)', val: 94 },
                    { label: 'Location & Time Proximity (20%)', val: 98 },
                  ].map((bar) => (
                    <div key={bar.label}>
                      <div className="flex justify-between text-xs font-medium text-slate-600 mb-1">
                        <span>{bar.label}</span>
                        <span className="text-slate-900 font-semibold">{bar.val}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-violet-600"
                          style={{ width: `${bar.val}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="rounded-xl bg-slate-900 text-white p-3.5 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <Lock className="w-4 h-4 text-indigo-400" />
                    <span>Ownership Verification: Private sticker clue challenged</span>
                  </div>
                  <span className="text-emerald-400 font-semibold">Protected</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Live Statistics Section */}
      <section className="border-y border-slate-200 bg-slate-50/70 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { label: 'Active Lost Reports', value: stats.totalLost, sub: 'Tracked in SQLite' },
              { label: 'Found Submissions', value: stats.totalFound, sub: 'With private clues' },
              { label: 'AI Potential Matches', value: stats.totalMatches, sub: 'Hybrid scored' },
              { label: 'Items Recovered', value: stats.totalRecovered, sub: 'Verified handovers' },
            ].map((s) => (
              <div key={s.label} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{s.label}</p>
                <p className="mt-2 text-3xl font-extrabold text-slate-900">{s.value}</p>
                <p className="mt-1 text-xs text-indigo-600 font-medium">{s.sub}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <h2 className="text-3xl font-bold text-slate-900">How FindIt AI Works</h2>
            <p className="mt-3 text-slate-600">
              From report submission to verified handover, six specialized AI agents collaborate automatically.
            </p>
          </div>

          <div className="grid md:grid-cols-4 gap-6">
            {[
              {
                step: '01',
                title: 'Report Lost or Found',
                desc: 'Submit descriptions, photos, locations, and confidential finder clues stored privately.',
                icon: Camera,
              },
              {
                step: '02',
                title: 'AI Understands & Analyzes',
                desc: 'NLP & Gemini Vision extract brands, colors, visual tags, and structured item attributes.',
                icon: Sparkles,
              },
              {
                step: '03',
                title: 'Hybrid Matching Engine',
                desc: 'Scores image, text, category, campus distance, and timeline compatibility transparently.',
                icon: Search,
              },
              {
                step: '04',
                title: 'Verify & Recover Safely',
                desc: 'Ownership questions test private clues before coordinating a dual-confirmed handover.',
                icon: ShieldCheck,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.step} className="rounded-2xl border border-slate-200 p-6 hover:border-indigo-200 hover:shadow-md transition">
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-bold text-slate-400">STEP {item.step}</span>
                  </div>
                  <h3 className="font-bold text-slate-900 mb-2">{item.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* AI-Powered Features */}
      <section id="features" className="py-20 bg-slate-50 border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <h2 className="text-3xl font-bold text-slate-900">Coordinated 6-Agent Architecture</h2>
            <p className="mt-3 text-slate-600">
              Every agent executes a focused backend service with automatic deterministic fallbacks.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              { name: 'Report Understanding Agent', icon: Layers, desc: 'Normalizes unstructured text into structured JSON attributes, brands, colors, and identifying marks.' },
              { name: 'Image Intelligence Agent', icon: Camera, desc: 'Uses Gemini Vision to extract objects, dominant colors, and visual characteristics without overclaiming.' },
              { name: 'Intelligent Matching Agent', icon: Sparkles, desc: 'Computes configurable weighted scores (Image 30%, Text 30%, Attributes 20%, Location 10%, Time 10%).' },
              { name: 'Ownership Verification Agent', icon: ShieldCheck, desc: 'Creates non-leading questions from private finder clues and requires deterministic verification.' },
              { name: 'Notification Agent', icon: Bell, desc: 'Dispatches real-time deduplicated alerts for matches, pending verifications, and recoveries.' },
              { name: 'Recovery Coordination Agent', icon: Route, desc: 'Maintains a complete recovery audit timeline and enforces dual-party or admin handover confirmation.' },
            ].map((agent) => {
              const Icon = agent.icon;
              return (
                <div key={agent.name} className="bg-white rounded-2xl border border-slate-200 p-6">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center mb-4">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="font-bold text-slate-900 mb-2">{agent.name}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{agent.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Recent Recovered Items */}
      <section id="recovered" className="py-20 bg-white border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <h2 className="text-3xl font-bold text-slate-900">Recent Recovery Activity</h2>
              <p className="mt-2 text-slate-600">Live records pulled directly from the FindIt AI database.</p>
            </div>
            <Link to="/browse" className="text-sm font-semibold text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1">
              Browse all campus reports <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {recentRecovered.map((rec) => (
              <div key={rec.id} className="rounded-2xl border border-slate-200 overflow-hidden bg-white shadow-2xs">
                <div className="h-44 bg-slate-100 flex items-center justify-center overflow-hidden">
                  {rec.image_path ? (
                    <img
                      src={resolveImageUrl(rec.image_path)}
                      alt={rec.item_name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <CheckCircle2 className="w-12 h-12 text-emerald-500" />
                  )}
                </div>
                <div className="p-5">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-semibold text-indigo-600 bg-indigo-50 px-2.5 py-0.5 rounded-full">
                      {rec.category}
                    </span>
                    <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full">
                      {rec.status}
                    </span>
                  </div>
                  <h3 className="font-bold text-slate-900">{rec.item_name}</h3>
                  <p className="text-xs text-slate-500 mt-1">
                    {rec.handover_location || rec.lost_location} · {rec.overall_score}% AI Match
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Demo Testimonials */}
      <section className="py-16 bg-slate-50 border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <span className="inline-block px-3 py-1 rounded-full bg-slate-200 text-slate-700 text-xs font-semibold uppercase tracking-wider mb-2">
              Demo Showcase Testimonials
            </span>
            <h2 className="text-2xl font-bold text-slate-900">Built for Campuses, Venues &amp; Events</h2>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                quote: '“I left my Dell laptop in the library before closing. FindIt AI matched it within minutes and verified my sticker clue without exposing my contact info.”',
                author: 'Aarav S. (Demo Student)',
                role: 'Computer Science Undergraduate',
              },
              {
                quote: '“As a finder, adding a private clue gave me confidence that only the real owner could claim the wallet I turned in at the auditorium.”',
                author: 'Rohan V. (Demo Student)',
                role: 'Campus Volunteer',
              },
              {
                quote: '“The multi-agent pipeline and manual review queue cut our lost-and-found desk backlog down while keeping an auditable recovery trail.”',
                author: 'Dr. Elena V. (Demo Admin)',
                role: 'Campus Student Affairs',
              },
            ].map((t) => (
              <div key={t.author} className="bg-white rounded-2xl border border-slate-200 p-6">
                <p className="text-sm text-slate-600 leading-relaxed">{t.quote}</p>
                <div className="mt-4 pt-4 border-t border-slate-100">
                  <p className="text-sm font-bold text-slate-900">{t.author}</p>
                  <p className="text-xs text-slate-500">{t.role}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-slate-900 text-slate-400 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-white font-bold">
            <Sparkles className="w-5 h-5 text-indigo-400" />
            <span>FindIt AI — The Lost &amp; Found Detective</span>
          </div>
          <p className="text-xs">
            Built for PromptWars x NIAT-Aurora Hackathon · Multi-Agent AI + SQLite + React
          </p>
        </div>
      </footer>
    </div>
  );
}
