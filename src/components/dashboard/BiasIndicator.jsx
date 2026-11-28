import { cn } from '@/lib/utils';
import { AlertTriangle, AlertCircle, CheckCircle, Minus } from 'lucide-react';

/**
 * BiasIndicator — shows a compact visual risk signal.
 * variant: 'dot' | 'badge' | 'bar' | 'inline'
 */
export default function BiasIndicator({ value, threshold = 80, label, variant = 'badge', className }) {
  const getRisk = () => {
    if (value === null || value === undefined) return { level: 'unknown', color: 'text-muted-foreground', bg: 'bg-muted/30', border: 'border-muted', icon: Minus, bar: 'bg-muted-foreground' };
    const pct = typeof value === 'number' ? value : parseFloat(value);
    if (pct >= threshold) return { level: 'Compliant', color: 'text-success', bg: 'bg-success/10', border: 'border-success/30', icon: CheckCircle, bar: 'bg-success' };
    if (pct >= threshold * 0.9) return { level: 'Warning', color: 'text-warning', bg: 'bg-warning/10', border: 'border-warning/30', icon: AlertTriangle, bar: 'bg-warning' };
    return { level: 'Non-Compliant', color: 'text-destructive', bg: 'bg-destructive/10', border: 'border-destructive/30', icon: AlertCircle, bar: 'bg-destructive' };
  };

  const risk = getRisk();
  const Icon = risk.icon;
  const numVal = typeof value === 'number' ? value : parseFloat(value);

  if (variant === 'dot') {
    return (
      <span className={cn('inline-flex items-center gap-1.5', className)}>
        <span className={cn('w-2 h-2 rounded-full flex-shrink-0', risk.bar, risk.level === 'Compliant' ? '' : 'animate-pulse')} />
        {label && <span className="text-xs text-muted-foreground">{label}</span>}
      </span>
    );
  }

  if (variant === 'bar') {
    return (
      <div className={cn('space-y-1', className)}>
        {label && <div className="flex justify-between text-xs">
          <span className="text-muted-foreground">{label}</span>
          <span className={cn('font-medium', risk.color)}>{numVal}%</span>
        </div>}
        <div className="h-1.5 bg-secondary rounded-full overflow-hidden">
          <div className={cn('h-full rounded-full transition-all duration-500', risk.bar)} style={{ width: `${Math.min(numVal, 100)}%` }} />
        </div>
        <div className="flex justify-between text-xs text-muted-foreground/60">
          <span>0%</span>
          <span className="text-muted-foreground">Threshold: {threshold}%</span>
          <span>100%</span>
        </div>
      </div>
    );
  }

  if (variant === 'inline') {
    return (
      <span className={cn('inline-flex items-center gap-1', risk.color, className)}>
        <Icon className="w-3.5 h-3.5" />
        <span className="text-xs font-medium">{risk.level}</span>
      </span>
    );
  }

  // default: badge
  return (
    <span className={cn(
      'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border',
      risk.bg, risk.color, risk.border, className
    )}>
      <Icon className="w-3 h-3" />
      {value !== null && value !== undefined ? `${numVal}%` : '—'}
      {label && <span className="opacity-70">· {label}</span>}
    </span>
  );
}