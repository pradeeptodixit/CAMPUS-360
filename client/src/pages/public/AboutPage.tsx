import { Link } from 'react-router-dom';
import { Award, Layers, Lock, Sparkles, Target } from 'lucide-react';
import { PublicLayout } from '../../components/layout/PublicLayout';
import { Badge, Button, Card } from '../../components/ui';

export const AboutPage = () => (
  <PublicLayout>
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-12">
      <div className="text-center max-w-3xl mx-auto">
        <Badge tone="gold" className="mb-4">
          <Sparkles className="w-3 h-3" /> Product Vision &amp; Origin
        </Badge>
        <h1 className="text-4xl sm:text-5xl font-bold text-white tracking-tight">
          About CAMPUS<span className="font-light text-sky-400">360</span>
        </h1>
        <p className="mt-3 text-lg text-slate-300 font-light">
          One Campus. One Intelligence. One Connected Future.
        </p>
        <div className="mt-6 inline-block rounded-xl border border-[#d4b06a]/35 bg-[#0d1424] px-6 py-3">
          <p className="text-xs uppercase tracking-[0.2em] text-[#d4b06a]">Creator &amp; Original Developer</p>
          <p className="font-display text-3xl text-[#f6e7c4] mt-0.5">Pradeepto Dixit</p>
          <p className="text-xs text-slate-400 mt-0.5">
            Conceptualized, Designed &amp; Engineered by Pradeepto Dixit
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="p-6">
          <Target className="w-5 h-5 text-sky-400 mb-3" />
          <h2 className="text-lg font-semibold text-white">The Problem Being Solved</h2>
          <p className="mt-2 text-sm text-slate-400 leading-relaxed">
            Modern educational institutions rely on fragmented, disconnected portals for courses,
            timetables, event registrations, helpdesk requests, campus announcements, and student
            portfolios. CAMPUS360 eliminates that fragmentation with a unified, institution-independent
            operating ecosystem where every role works from shared, persistent truth.
          </p>
        </Card>

        <Card className="p-6">
          <Layers className="w-5 h-5 text-blue-400 mb-3" />
          <h2 className="text-lg font-semibold text-white">Technology Philosophy</h2>
          <p className="mt-2 text-sm text-slate-400 leading-relaxed">
            Engineered on a genuine MERN architecture — MongoDB, Express.js, React with TypeScript,
            and Node.js — augmented with real-time Socket.IO communication, OpenAPI documentation,
            Leaflet campus mapping, and transparent, deterministic intelligence rather than black-box
            automation.
          </p>
        </Card>

        <Card className="p-6">
          <Lock className="w-5 h-5 text-emerald-400 mb-3" />
          <h2 className="text-lg font-semibold text-white">Privacy, Fairness &amp; Trust</h2>
          <p className="mt-2 text-sm text-slate-400 leading-relaxed">
            Supportive engagement indicators never label students punitively or make automated
            academic decisions. Institutional analytics apply minimum cohort thresholds, every skill
            verification status is explicitly audited, and users control their own public profile
            visibility.
          </p>
        </Card>

        <Card className="p-6">
          <Award className="w-5 h-5 text-[#e6cca0] mb-3" />
          <h2 className="text-lg font-semibold text-white">Original Development Attribution</h2>
          <p className="mt-2 text-sm text-slate-400 leading-relaxed">
            CAMPUS360 is an original full-stack software system created as the capstone outcome of
            Full Stack Development (MERN Stack) training by <strong className="text-[#f0dbb2]">Pradeepto Dixit</strong>.
            All system architecture, interface engineering, data modeling, and intelligence workflows
            were designed for standalone institutional deployment.
          </p>
        </Card>
      </div>

      <Card className="p-6 text-center bg-[#0d1424]">
        <p className="text-sm text-slate-300">
          Copyright © 2026 Pradeepto Dixit. All rights reserved.
        </p>
        <p className="text-xs text-slate-500 mt-1">
          This notice serves as an authorship and attribution statement for the original CAMPUS360 software project.
        </p>
        <div className="mt-5 flex justify-center gap-3">
          <Link to="/login">
            <Button>Sign In to CAMPUS360</Button>
          </Link>
          <Link to="/verify">
            <Button variant="outline">Verify a Certificate</Button>
          </Link>
        </div>
      </Card>
    </div>
  </PublicLayout>
);
