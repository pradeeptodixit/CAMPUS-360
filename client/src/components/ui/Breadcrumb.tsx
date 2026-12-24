import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

export const Breadcrumb = ({ items }: { items: BreadcrumbItem[] }) => (
  <nav aria-label="Breadcrumb" className="flex items-center flex-wrap gap-1.5 text-xs text-slate-400 mb-3">
    {items.map((item, idx) => (
      <span key={item.label} className="inline-flex items-center gap-1.5">
        {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-slate-600" />}
        {item.to ? (
          <Link to={item.to} className="hover:text-white transition-colors">
            {item.label}
          </Link>
        ) : (
          <span className="text-slate-200 font-medium">{item.label}</span>
        )}
      </span>
    ))}
  </nav>
);
