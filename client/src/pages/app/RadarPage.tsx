import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Compass, ExternalLink, Info, Sparkles } from 'lucide-react';
import { Badge, Button, Card, EmptyState, PageHeader, Skeleton, Tabs } from '../../components/ui';
import { api } from '../../services/api';
import { formatDate } from '../../utils/format';

interface RadarData {
  disclaimer: string;
  summary: Record<string, number | null>;
  indicators: {
    id: string;
    label: string;
    status: 'POSITIVE' | 'ATTENTION' | 'OPPORTUNITY';
    summary: string;
    explanation: string;
    metric: string;
  }[];
  recommendedResources: {
    _id: string;
    title: string;
    type: string;
    url: string;
    reason: string;
    course?: { code?: string };
  }[];
}

interface OpportunityData {
  transparencyNote: string;
  events: {
    event: { _id: string; title: string; category: string; venue: string; startDate: string };
    score: number;
    reasons: string[];
  }[];
  projects: {
    project: { _id: string; title: string; category: string; requiredSkills: string[] };
    score: number;
    reasons: string[];
  }[];
}

export const RadarPage = () => {
  const [tab, setTab] = useState('radar');
  const [radar, setRadar] = useState<RadarData | null>(null);
  const [opps, setOpps] = useState<OpportunityData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      api.get<RadarData>('/intelligence/radar'),
      api.get<OpportunityData>('/intelligence/opportunities'),
    ])
      .then(([rRes, oRes]) => {
        setRadar(rRes.data);
        setOpps(oRes.data);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-16 w-72" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        badge="Systems 05 & 06 · Transparent Campus Intelligence"
        title="Success Radar & Opportunity Engine"
        subtitle="Supportive, explainable indicators and rule-based opportunity recommendations grounded in your actual records."
      />

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'radar', label: 'Student Success Radar' },
          { id: 'opportunities', label: 'Recommended Opportunities' },
        ]}
      />

      {tab === 'radar' && radar && (
        <div className="space-y-5">
          <div className="p-4 rounded-xl border border-sky-500/30 bg-sky-500/5 flex items-start gap-3">
            <Info className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
            <p className="text-xs text-slate-300 leading-relaxed">{radar.disclaimer}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {radar.indicators.map((ind) => (
              <Card key={ind.id} className="p-5 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-white">{ind.label}</h3>
                    <p className="text-xs text-slate-300 mt-0.5">{ind.summary}</p>
                  </div>
                  <Badge
                    tone={
                      ind.status === 'POSITIVE'
                        ? 'emerald'
                        : ind.status === 'ATTENTION'
                          ? 'amber'
                          : 'cyan'
                    }
                  >
                    {ind.metric}
                  </Badge>
                </div>
                <p className="text-xs text-slate-400 pt-2 border-t border-slate-800/80">
                  <strong className="text-slate-300">Why this indicator appears:</strong>{' '}
                  {ind.explanation}
                </p>
              </Card>
            ))}
          </div>

          {radar.recommendedResources.length > 0 && (
            <Card className="p-5">
              <h2 className="text-base font-semibold text-white mb-3 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#e6cca0]" />
                Smart Resource Recommendations
              </h2>
              <div className="space-y-2.5">
                {radar.recommendedResources.map((res) => (
                  <div key={res._id} className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-800 bg-[#0b1220]">
                    <div>
                      <p className="text-sm font-medium text-white">{res.title}</p>
                      <p className="text-xs text-slate-400">{res.reason} · {res.course?.code}</p>
                    </div>
                    <a
                      href={res.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sky-400 hover:text-sky-300 p-1.5"
                      aria-label={`Open ${res.title}`}
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}

      {tab === 'opportunities' && opps && (
        <div className="space-y-6">
          <p className="text-xs text-slate-400 bg-[#0d1424] border border-slate-800 rounded-xl p-3.5">
            <Compass className="w-4 h-4 inline mr-1.5 text-sky-400" />
            {opps.transparencyNote}
          </p>

          <div>
            <h2 className="text-base font-semibold text-white mb-3">Matched Campus Events</h2>
            {opps.events.length === 0 ? (
              <EmptyState title="No New Event Suggestions" description="You have registered for all matching upcoming events." />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {opps.events.map((item) => (
                  <Card key={item.event._id} className="p-5 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <Badge tone="blue">{item.event.category}</Badge>
                        <Badge tone="emerald">Match Score: {item.score}</Badge>
                      </div>
                      <h3 className="text-base font-semibold text-white">{item.event.title}</h3>
                      <p className="text-xs text-slate-400 mt-1">
                        {item.event.venue} · {formatDate(item.event.startDate)}
                      </p>
                      <ul className="mt-3 space-y-1 text-xs text-slate-300">
                        {item.reasons.map((r) => (
                          <li key={r} className="flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            {r}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <Link to="/app/events">
                      <Button size="sm" variant="outline" className="w-full">View in Events</Button>
                    </Link>
                  </Card>
                ))}
              </div>
            )}
          </div>

          <div>
            <h2 className="text-base font-semibold text-white mb-3">Matched Project Collaborations</h2>
            {opps.projects.length === 0 ? (
              <EmptyState title="No Recruiting Projects Matched" description="Check the Collaborative Project Studio to start a new team." />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {opps.projects.map((item) => (
                  <Card key={item.project._id} className="p-5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <Badge tone="violet">{item.project.category}</Badge>
                      <Badge tone="cyan">Score: {item.score}</Badge>
                    </div>
                    <h3 className="text-base font-semibold text-white">{item.project.title}</h3>
                    <p className="text-xs text-slate-300">{item.reasons.join(' · ')}</p>
                    <Link to="/app/projects">
                      <Button size="sm" variant="outline">Explore Project Studio</Button>
                    </Link>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
