import { RadialBarChart, RadialBar, ResponsiveContainer } from 'recharts';
import { cn } from '@/lib/utils';

export default function BiasGauge({ value, label, description }) {
  const getRisk = (val) => {
    if (val === null || val === undefined || !Number.isFinite(Number(val))) {
      return { label: 'Insufficient data', color: '#94a3b8', bg: 'bg-muted/30', text: 'text-muted-foreground' };
    }
    if (val >= 80) return { label: 'Higher ratio', color: '#22c55e', bg: 'bg-success/10', text: 'text-success' };
    if (val >= 60) return { label: 'Review', color: '#f59e0b', bg: 'bg-warning/10', text: 'text-warning' };
    return { label: 'Lower ratio', color: '#ef4444', bg: 'bg-destructive/10', text: 'text-destructive' };
  };

  const hasValue = value !== null && value !== undefined && Number.isFinite(Number(value));
  const risk = getRisk(value);
  const data = [{ value: hasValue ? Math.max(0, Math.min(100, Number(value))) : 0, fill: risk.color }];

  return (
    <div className="bg-card border border-border rounded-xl p-5">
      <h3 className="text-sm font-medium text-foreground mb-4">{label}</h3>
      <div className="relative h-36">
        <ResponsiveContainer width="100%" height="100%">
          <RadialBarChart
            cx="50%" cy="75%"
            innerRadius="60%" outerRadius="90%"
            startAngle={180} endAngle={0}
            data={data}
          >
            <RadialBar dataKey="value" cornerRadius={6} background={{ fill: 'hsl(var(--secondary))' }} />
          </RadialBarChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 flex flex-col items-center justify-end pb-2">
          <span className={cn("text-2xl font-bold font-dm", risk.text)}>{hasValue ? `${value}%` : '—'}</span>
          <span className={cn("text-xs font-medium px-2 py-0.5 rounded-full mt-1", risk.bg, risk.text)}>{risk.label}</span>
        </div>
      </div>
      {description && <p className="text-xs text-muted-foreground mt-3 text-center">{description}</p>}
    </div>
  );
}