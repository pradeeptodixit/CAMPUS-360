import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Award,
  BookOpen,
  CalendarClock,
  CalendarDays,
  Compass,
  FolderKanban,
  Library,
  LifeBuoy,
  MapPin,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { PublicLayout } from '../../components/layout/PublicLayout';
import { Badge, Button, Card } from '../../components/ui';

const ECOSYSTEM_MODULES = [
  { icon: <BookOpen className="w-5 h-5 text-sky-400" />, title: 'Academic Intelligence Hub', desc: 'Courses, workspaces, materials, assignments, submissions, and grading with persistent MongoDB storage.' },
  { icon: <CalendarClock className="w-5 h-5 text-blue-400" />, title: 'Smart Timetable Engine', desc: 'Deterministic overlap detection for rooms, faculty, and sections with alternative slot suggestions.' },
  { icon: <CalendarDays className="w-5 h-5 text-indigo-400" />, title: 'Events & Certificates', desc: 'Capacity-safe atomic registration, waitlists, QR attendance check-in, and publicly verifiable certificates.' },
  { icon: <Compass className="w-5 h-5 text-emerald-400" />, title: 'Student Success Radar', desc: 'Supportive, explainable engagement indicators derived strictly from permitted academic activity.' },
  { icon: <Award className="w-5 h-5 text-[#e6cca0]" />, title: 'Digital Skill Passport', desc: 'Track technical and soft skills across SELF_REPORTED, EVIDENCE_SUBMITTED, and faculty-VERIFIED tiers.' },
  { icon: <FolderKanban className="w-5 h-5 text-violet-400" />, title: 'Collaborative Project Studio', desc: 'Team formation, task boards, milestones, mentoring requests, and private workspace isolation.' },
  { icon: <MessageSquare className="w-5 h-5 text-cyan-400" />, title: 'Community & Q&A Network', desc: 'Moderated academic discussions, study groups, upvotes, accepted answers, and abuse reporting.' },
  { icon: <LifeBuoy className="w-5 h-5 text-amber-400" />, title: 'Smart Campus Helpdesk', desc: 'SLA-tracked tickets, department routing, escalation history, internal notes, and real-time updates.' },
  { icon: <Activity className="w-5 h-5 text-rose-400" />, title: 'Campus Pulse Analytics', desc: 'Privacy-preserving MongoDB aggregations enforcing minimum cohort thresholds.' },
  { icon: <Wallet className="w-5 h-5 text-emerald-300" />, title: 'Non-Financial Campus Wallet', desc: 'Immutable ledger of participation points, achievements, volunteer credits, and perk redemptions.' },
  { icon: <MapPin className="w-5 h-5 text-sky-300" />, title: 'Campus Digital Twin', desc: 'Interactive Leaflet campus map uniting buildings, rooms, active events, and facility tickets.' },
  { icon: <Library className="w-5 h-5 text-blue-300" />, title: 'Institutional Knowledge Hub', desc: 'Versioned policy repository with a grounded assistant that cites official documents and never fabricates.' },
];

export const LandingPage = () => {
  return (
    <PublicLayout>
      {/* Hero Section — Prominent Creator Attribution Above the Fold */}
      <section className="relative overflow-hidden border-b border-slate-800/80 campus-grid-bg">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(37,99,235,0.22),transparent_62%)]"
        />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-20 sm:pt-24 sm:pb-28">
          <div className="max-w-4xl mx-auto text-center">
            <Badge tone="cyan" className="mb-6">
              <Sparkles className="w-3 h-3" />
              The Intelligent Digital University Ecosystem
            </Badge>

            <h1 className="text-5xl sm:text-7xl font-bold tracking-tight text-white">
              CAMPUS<span className="font-light text-sky-400">360</span>
            </h1>

            <p className="mt-4 text-lg sm:text-2xl text-slate-300 font-light tracking-wide">
              One Campus. One Intelligence. One Connected Future.
            </p>

            {/* Refined, Unmistakable Creator Attribution Directly in Hero */}
            <div className="mt-8 inline-flex flex-col items-center rounded-2xl border border-[#d4b06a]/35 bg-[#0d1424]/85 px-7 py-4 shadow-xl shadow-black/40 backdrop-blur-sm">
              <span className="text-[11px] uppercase tracking-[0.22em] text-[#d4b06a] font-semibold">
                An Original Project by
              </span>
              <span className="mt-1 font-display text-3xl sm:text-4xl tracking-wide text-[#f6e7c4]">
                PRADEEPTO DIXIT
              </span>
              <span className="mt-1 text-xs text-slate-400">
                Conceptualized, Designed &amp; Engineered by Pradeepto Dixit
              </span>
            </div>

            <p className="mt-7 text-sm sm:text-base text-slate-400 max-w-2xl mx-auto leading-relaxed">
              An interconnected, institution-independent campus operating platform unifying academic
              management, deterministic scheduling, verifiable credentials, collaborative projects,
              SLA-driven helpdesk operations, and transparent institutional intelligence.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link to="/register">
                <Button size="lg" className="gap-2">
                  Enter Campus Platform
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
              <Link to="/login">
                <Button variant="outline" size="lg">
                  Sign In to Workspace
                </Button>
              </Link>
              <Link to="/verify">
                <Button variant="gold" size="lg">
                  Verify Certificate
                </Button>
              </Link>
            </div>
          </div>

          {/* Core Architectural Highlights */}
          <div className="mt-16 grid grid-cols-2 lg:grid-cols-4 gap-4 max-w-5xl mx-auto">
            {[
              { value: '17', label: 'Integrated Systems' },
              { value: '5', label: 'Role-Based Workspaces' },
              { value: 'Real-Time', label: 'Authorized Socket Events' },
              { value: 'Multi-Tenant', label: 'Institution Isolation' },
            ].map((item) => (
              <Card key={item.label} className="p-4 text-center bg-[#0d1424]/85">
                <p className="text-2xl font-semibold text-white">{item.value}</p>
                <p className="mt-1 text-xs text-slate-400">{item.label}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Interconnected Systems */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="max-w-2xl mb-12">
          <Badge tone="blue" className="mb-3">
            Unified Architecture
          </Badge>
          <h2 className="text-3xl sm:text-4xl font-semibold text-white tracking-tight">
            Replacing fragmented campus apps with one coherent ecosystem
          </h2>
          <p className="mt-3 text-sm text-slate-400 leading-relaxed">
            Every module reads and persists real data through a secured Express REST API, MongoDB
            schemas with strict institution isolation, and role-checked Socket.IO channels.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {ECOSYSTEM_MODULES.map((mod) => (
            <Card
              key={mod.title}
              className="p-5 hover:border-blue-500/40 transition-colors flex flex-col gap-3"
            >
              <div className="w-10 h-10 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center">
                {mod.icon}
              </div>
              <div>
                <h3 className="text-base font-semibold text-white">{mod.title}</h3>
                <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">{mod.desc}</p>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* Governance & Trust */}
      <section className="border-y border-slate-800/80 bg-[#0a1020]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="p-6">
            <ShieldCheck className="w-6 h-6 text-emerald-400 mb-3" />
            <h3 className="text-base font-semibold text-white">Security &amp; Tenant Isolation</h3>
            <p className="mt-2 text-xs text-slate-400 leading-relaxed">
              Every backend endpoint enforces verified JWT credentials, five-tier RBAC, Zod input
              validation, NoSQL sanitization, rate limiting, and institutional record isolation.
            </p>
          </Card>
          <Card className="p-6">
            <Compass className="w-6 h-6 text-sky-400 mb-3" />
            <h3 className="text-base font-semibold text-white">Explainable Intelligence</h3>
            <p className="mt-2 text-xs text-slate-400 leading-relaxed">
              Zero black-box labels or fabricated AI scores. Recommendations, scheduling conflict
              checks, queue wait estimates, and Student Success indicators are deterministic and transparent.
            </p>
          </Card>
          <Card className="p-6">
            <Sparkles className="w-6 h-6 text-[#e6cca0] mb-3" />
            <h3 className="text-base font-semibold text-white">About the Creator</h3>
            <p className="mt-2 text-xs text-slate-400 leading-relaxed">
              CAMPUS360 is an original full-stack engineering project conceptualized, designed, and
              engineered by <strong className="text-[#f0dbb2]">Pradeepto Dixit</strong>.
            </p>
            <Link to="/about" className="inline-flex items-center gap-1 mt-4 text-xs text-sky-400 hover:text-sky-300 font-medium">
              Read the product story <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </Card>
        </div>
      </section>
    </PublicLayout>
  );
};
