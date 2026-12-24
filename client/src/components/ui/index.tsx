import React, { Component, type ReactNode } from 'react';
import { cn } from '../../utils/cn';
import { AlertTriangle, Inbox, X } from 'lucide-react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'gold';
  size?: 'sm' | 'md' | 'lg';
}

export const Button = ({
  variant = 'primary',
  size = 'md',
  className,
  type = 'button',
  ...props
}: ButtonProps) => {
  const variants: Record<string, string> = {
    primary: 'bg-blue-600 hover:bg-blue-500 text-white border border-blue-500/40 shadow-sm',
    secondary: 'bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700',
    outline: 'bg-transparent hover:bg-slate-800/70 text-slate-200 border border-slate-700/80',
    ghost: 'bg-transparent hover:bg-slate-800/60 text-slate-300 border border-transparent',
    danger: 'bg-rose-600/90 hover:bg-rose-500 text-white border border-rose-500/40',
    gold: 'bg-[#c8a86b]/15 hover:bg-[#c8a86b]/25 text-[#e6cca0] border border-[#c8a86b]/45',
  };
  const sizes: Record<string, string> = {
    sm: 'px-3 py-1.5 text-xs rounded-lg gap-1.5',
    md: 'px-4 py-2 text-sm rounded-lg gap-2',
    lg: 'px-6 py-2.5 text-sm rounded-xl gap-2',
  };
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer',
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    />
  );
};

export const Card = ({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      'rounded-xl border border-slate-800/90 bg-[#10182b] text-slate-100 shadow-sm',
      className
    )}
    {...props}
  >
    {children}
  </div>
);

export const Badge = ({
  className,
  tone = 'slate',
  children,
}: {
  className?: string;
  tone?: 'slate' | 'blue' | 'cyan' | 'emerald' | 'amber' | 'rose' | 'gold' | 'violet';
  children: ReactNode;
}) => {
  const tones: Record<string, string> = {
    slate: 'bg-slate-800 text-slate-300 border-slate-700',
    blue: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
    cyan: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    emerald: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    amber: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    rose: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    gold: 'bg-[#d4b06a]/15 text-[#e9d2a2] border-[#d4b06a]/35',
    violet: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap',
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
};

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        'w-full rounded-lg border border-slate-700/80 bg-[#0a1020] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none',
        className
      )}
      {...props}
    />
  )
);
Input.displayName = 'Input';

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      'w-full rounded-lg border border-slate-700/80 bg-[#0a1020] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none',
      className
    )}
    {...props}
  />
));
Textarea.displayName = 'Textarea';

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      'w-full rounded-lg border border-slate-700/80 bg-[#0a1020] px-3 py-2 text-sm text-slate-100 focus:border-blue-500 focus:outline-none',
      className
    )}
    {...props}
  >
    {children}
  </select>
));
Select.displayName = 'Select';

export const Label = ({
  className,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement>) => (
  <label className={cn('block text-xs font-medium text-slate-300 mb-1.5', className)} {...props} />
);

export const StatCard = ({
  label,
  value,
  hint,
  icon,
  tone = 'blue',
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon: ReactNode;
  tone?: 'blue' | 'cyan' | 'emerald' | 'amber' | 'violet' | 'gold';
}) => {
  const iconTone: Record<string, string> = {
    blue: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
    cyan: 'bg-sky-500/10 text-sky-400 border-sky-500/20',
    emerald: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    amber: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
    violet: 'bg-violet-500/10 text-violet-400 border-violet-500/20',
    gold: 'bg-[#d4b06a]/10 text-[#e6cca0] border-[#d4b06a]/25',
  };
  return (
    <Card className="p-4 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs font-medium text-slate-400 uppercase tracking-wider truncate">{label}</p>
        <p className="mt-1.5 text-2xl font-semibold text-white tracking-tight">{value}</p>
        {hint && <p className="mt-1 text-xs text-slate-500 truncate">{hint}</p>}
      </div>
      <div className={cn('w-9 h-9 rounded-lg border flex items-center justify-center shrink-0', iconTone[tone])}>
        {icon}
      </div>
    </Card>
  );
};

export const PageHeader = ({
  title,
  subtitle,
  badge,
  actions,
}: {
  title: string;
  subtitle?: string;
  badge?: string;
  actions?: ReactNode;
}) => (
  <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-6">
    <div>
      {badge && (
        <Badge tone="cyan" className="mb-2">
          {badge}
        </Badge>
      )}
      <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">{title}</h1>
      {subtitle && <p className="mt-1 text-sm text-slate-400 max-w-2xl">{subtitle}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);

export const Modal = ({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-lg',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  maxWidth?: string;
}) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className={cn(
          'w-full rounded-2xl border border-slate-700/80 bg-[#0d1424] shadow-2xl max-h-[90vh] flex flex-col',
          maxWidth
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 p-5 border-b border-slate-800">
          <div>
            <h2 className="text-lg font-semibold text-white">{title}</h2>
            {subtitle && <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            aria-label="Close modal"
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
};

export const EmptyState = ({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) => (
  <div className="flex flex-col items-center justify-center text-center py-12 px-4 rounded-xl border border-dashed border-slate-800 bg-[#0b1220]">
    <div className="w-11 h-11 rounded-full bg-slate-800/80 flex items-center justify-center text-slate-400 mb-3">
      <Inbox className="w-5 h-5" />
    </div>
    <h3 className="text-sm font-semibold text-slate-200">{title}</h3>
    <p className="mt-1 text-xs text-slate-400 max-w-md">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const Skeleton = ({ className }: { className?: string }) => (
  <div className={cn('animate-pulse rounded-lg bg-slate-800/70', className)} />
);

export const Tabs = ({
  tabs,
  active,
  onChange,
}: {
  tabs: { id: string; label: string; count?: number }[];
  active: string;
  onChange: (id: string) => void;
}) => (
  <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-800 mb-5" role="tablist">
    {tabs.map((tab) => (
      <button
        key={tab.id}
        role="tab"
        aria-selected={active === tab.id}
        onClick={() => onChange(tab.id)}
        className={cn(
          'px-3.5 py-2.5 text-sm font-medium whitespace-nowrap border-b-2 transition-colors cursor-pointer flex items-center gap-1.5',
          active === tab.id
            ? 'border-blue-500 text-white'
            : 'border-transparent text-slate-400 hover:text-slate-200'
        )}
      >
        {tab.label}
        {typeof tab.count === 'number' && (
          <span className="text-[11px] px-1.5 py-0.2 rounded-full bg-slate-800 text-slate-300">
            {tab.count}
          </span>
        )}
      </button>
    ))}
  </div>
);

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#070b14] p-6">
          <Card className="max-w-md w-full p-6 text-center">
            <AlertTriangle className="w-8 h-8 text-amber-400 mx-auto mb-3" />
            <h1 className="text-lg font-semibold text-white">Unexpected Interface Error</h1>
            <p className="text-xs text-slate-400 mt-2">{this.state.message}</p>
            <Button className="mt-5" onClick={() => window.location.reload()}>
              Reload Application
            </Button>
          </Card>
        </div>
      );
    }
    return this.props.children;
  }
}
