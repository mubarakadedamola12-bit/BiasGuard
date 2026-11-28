import { cn } from '@/lib/utils';
import { AlertTriangle, AlertCircle, Info, CheckCircle } from 'lucide-react';

const severityConfig = {
  Critical: { icon: AlertCircle, className: 'bg-destructive/15 text-destructive border-destructive/30', dot: 'bg-destructive' },
  High: { icon: AlertTriangle, className: 'bg-warning/15 text-warning border-warning/30', dot: 'bg-warning' },
  Medium: { icon: Info, className: 'bg-info/15 text-info border-info/30', dot: 'bg-info' },
  Low: { icon: Info, className: 'bg-success/15 text-success border-success/30', dot: 'bg-success' },
};

export default function AlertBadge({ severity }) {
  const config = severityConfig[severity] || severityConfig.Low;
  const Icon = config.icon;
  return (
    <span className={cn("inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium border", config.className)}>
      <span className={cn("w-1.5 h-1.5 rounded-full", config.dot)} />
      {severity}
    </span>
  );
}