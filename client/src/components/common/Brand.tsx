import { Link } from 'react-router-dom';

export const CampusLogo = ({ compact = false }: { compact?: boolean }) => (
  <Link to="/" className="inline-flex items-center gap-2.5 group shrink-0">
    <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 via-sky-500 to-indigo-700 flex items-center justify-center shadow-lg shadow-blue-950/50 border border-sky-300/30">
      <svg viewBox="0 0 24 24" className="w-5 h-5 text-white" fill="none" stroke="currentColor" strokeWidth="1.9">
        <circle cx="12" cy="12" r="9" opacity="0.65" />
        <path d="M12 3a9 9 0 0 1 7.79 13.5" strokeLinecap="round" />
        <path d="M8.5 14.5L12 8l3.5 6.5" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="12" cy="14.5" r="1.2" fill="currentColor" />
      </svg>
    </div>
    {!compact && (
      <div className="leading-tight">
        <div className="flex items-baseline gap-1.5">
          <span className="text-base font-bold tracking-tight text-white">CAMPUS</span>
          <span className="text-base font-light text-sky-400">360</span>
        </div>
        <span className="block text-[10px] tracking-[0.14em] uppercase text-[#d4b06a]/90 font-medium">
          By Pradeepto Dixit
        </span>
      </div>
    )}
  </Link>
);

export const CreatorSignature = ({ subtle = false }: { subtle?: boolean }) => (
  <div className={subtle ? 'text-xs text-slate-400' : 'text-sm text-slate-300'}>
    <span>Conceptualized, Designed &amp; Engineered by </span>
    <span className="font-semibold text-[#e8d1a0] tracking-wide">Pradeepto Dixit</span>
  </div>
);
