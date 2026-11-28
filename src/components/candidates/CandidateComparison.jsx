import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Flag, X, GitCompare } from 'lucide-react';

const METRICS = [
  { key: 'resume_score',     label: 'Resume Score',     threshold: 70 },
  { key: 'assessment_score', label: 'Assessment Score',  threshold: 70 },
  { key: 'interview_score',  label: 'Interview Score',   threshold: 70 },
  { key: 'final_score',      label: 'Final Score',       threshold: 70 },
];

const DEMO_FIELDS = [
  { key: 'gender',          label: 'Gender' },
  { key: 'ethnicity',       label: 'Ethnicity' },
  { key: 'age_group',       label: 'Age Group' },
  { key: 'education_level', label: 'Education' },
  { key: 'years_experience',label: 'Experience', suffix: ' yrs' },
  { key: 'department',      label: 'Department' },
  { key: 'job_level',       label: 'Job Level' },
  { key: 'source',          label: 'Source' },
];

function ScoreBar({ value, threshold }) {
  if (value == null) return <span className="text-xs text-muted-foreground">—</span>;
  const pct = Math.min(value, 100);
  const color = value >= threshold ? 'bg-success' : value >= threshold * 0.8 ? 'bg-warning' : 'bg-destructive';
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs">
        <span className="font-semibold text-foreground">{value}</span>
        <span className="text-muted-foreground">/ 100</span>
      </div>
      <div className="h-2 bg-secondary rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${color} transition-all`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function getBiasRisk(c) {
  if (!c?.assessment_score || !c?.interview_score) return null;
  const gap = Math.abs(c.assessment_score - c.interview_score);
  if (gap > 20) return { label: 'High', cls: 'bg-destructive/10 text-destructive' };
  if (gap > 10) return { label: 'Medium', cls: 'bg-warning/10 text-warning' };
  return { label: 'Low', cls: 'bg-success/10 text-success' };
}

function CandidateSlot({ candidate, label, onRemove, candidates, onSelect }) {
  const [open, setOpen] = useState(false);

  if (!candidate) {
    return (
      <div className="flex-1 border-2 border-dashed border-border rounded-xl flex flex-col items-center justify-center gap-3 min-h-[140px] p-4 relative">
        <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">{label}</p>
        <Button size="sm" variant="outline" onClick={() => setOpen(true)} className="text-xs">
          <GitCompare className="w-3.5 h-3.5 mr-1.5" /> Select Candidate
        </Button>
        {open && (
          <div className="absolute top-full mt-2 left-0 right-0 bg-card border border-border rounded-xl shadow-xl z-50 max-h-56 overflow-y-auto">
            {candidates.map(c => (
              <button key={c.id} onClick={() => { onSelect(c); setOpen(false); }}
                className="w-full text-left px-3 py-2 hover:bg-secondary transition-colors text-sm border-b border-border/50 last:border-0">
                <p className="font-medium text-foreground">{c.name}</p>
                <p className="text-xs text-muted-foreground">{c.role || '—'} · {c.department || '—'}</p>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  const risk = getBiasRisk(candidate);

  return (
    <div className="flex-1 bg-card border border-border rounded-xl p-4 space-y-3 relative">
      <button onClick={onRemove} className="absolute top-3 right-3 text-muted-foreground hover:text-foreground">
        <X className="w-3.5 h-3.5" />
      </button>
      <div>
        <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider mb-1">{label}</p>
        <div className="flex items-center gap-1.5">
          {candidate.bias_flag && <Flag className="w-3 h-3 text-destructive flex-shrink-0" />}
          <p className="font-semibold text-foreground">{candidate.name}</p>
        </div>
        <p className="text-xs text-muted-foreground mt-0.5">{candidate.role || '—'} · {candidate.department || '—'}</p>
        <div className="flex items-center gap-2 mt-1.5">
          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
            candidate.status === 'Hired' ? 'bg-success/10 text-success' :
            candidate.status === 'Rejected' ? 'bg-destructive/10 text-destructive' :
            'bg-secondary text-muted-foreground'}`}>{candidate.status}</span>
          {risk && <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${risk.cls}`}>{risk.label} Risk</span>}
          {candidate.bias_flag && <span className="text-xs px-2 py-0.5 rounded-full bg-destructive/10 text-destructive font-medium">Flagged</span>}
        </div>
      </div>
    </div>
  );
}

export default function CandidateComparison({ open, onClose, candidates }) {
  const [left, setLeft] = useState(null);
  const [right, setRight] = useState(null);

  const availableForLeft = candidates.filter(c => c.id !== right?.id);
  const availableForRight = candidates.filter(c => c.id !== left?.id);

  const renderDelta = (a, b) => {
    if (a == null || b == null) return null;
    const diff = a - b;
    if (diff === 0) return <span className="text-xs text-muted-foreground">tie</span>;
    return (
      <span className={`text-xs font-semibold ${diff > 0 ? 'text-success' : 'text-destructive'}`}>
        {diff > 0 ? '+' : ''}{diff.toFixed(1)}
      </span>
    );
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="bg-card border-border max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <GitCompare className="w-4 h-4 text-primary" /> Side-by-Side Candidate Comparison
          </DialogTitle>
        </DialogHeader>

        {/* Candidate Slots */}
        <div className="flex gap-3 mt-1">
          <CandidateSlot label="Candidate A" candidate={left} onRemove={() => setLeft(null)} candidates={availableForLeft} onSelect={setLeft} />
          <div className="flex items-center justify-center px-1">
            <div className="text-xs text-muted-foreground font-bold">VS</div>
          </div>
          <CandidateSlot label="Candidate B" candidate={right} onRemove={() => setRight(null)} candidates={availableForRight} onSelect={setRight} />
        </div>

        {left && right && (
          <div className="space-y-5 mt-2">
            {/* Demographics */}
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Demographics</p>
              <div className="bg-secondary/30 rounded-xl overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-2 px-3 text-xs text-muted-foreground font-medium w-[30%]">Field</th>
                      <th className="text-center py-2 px-3 text-xs font-medium text-foreground w-[35%]">{left.name.split(' ')[0]}</th>
                      <th className="text-center py-2 px-3 text-xs font-medium text-foreground w-[35%]">{right.name.split(' ')[0]}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/40">
                    {DEMO_FIELDS.map(({ key, label, suffix }) => {
                      const lv = left[key] != null ? `${left[key]}${suffix || ''}` : '—';
                      const rv = right[key] != null ? `${right[key]}${suffix || ''}` : '—';
                      return (
                        <tr key={key}>
                          <td className="py-2 px-3 text-xs text-muted-foreground">{label}</td>
                          <td className="py-2 px-3 text-center text-xs text-foreground">{lv}</td>
                          <td className="py-2 px-3 text-center text-xs text-foreground">{rv}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Scores + Bias Metrics */}
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Bias Metrics & Scores</p>
              <div className="space-y-3">
                {METRICS.map(({ key, label, threshold }) => {
                  const lv = left[key] != null ? parseFloat(left[key]) : null;
                  const rv = right[key] != null ? parseFloat(right[key]) : null;
                  if (lv == null && rv == null) return null;
                  return (
                    <div key={key} className="grid grid-cols-[1fr_auto_1fr] gap-3 items-center">
                      <div className="space-y-1">
                        <p className="text-xs text-muted-foreground">{label}</p>
                        <ScoreBar value={lv} threshold={threshold} />
                      </div>
                      <div className="text-center min-w-[40px]">
                        <p className="text-xs text-muted-foreground mb-1">Δ</p>
                        {renderDelta(lv, rv)}
                      </div>
                      <div className="space-y-1">
                        <p className="text-xs text-muted-foreground text-right">{label}</p>
                        <ScoreBar value={rv} threshold={threshold} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Bias Flags */}
            <div className="grid grid-cols-2 gap-3">
              {[left, right].map((c, i) => (
                <div key={i} className={`rounded-xl p-3 border text-xs ${c.bias_flag ? 'bg-destructive/5 border-destructive/30' : 'bg-success/5 border-success/30'}`}>
                  <div className="flex items-center gap-1.5 mb-1">
                    <Flag className={`w-3 h-3 ${c.bias_flag ? 'text-destructive' : 'text-success'}`} />
                    <span className={`font-semibold ${c.bias_flag ? 'text-destructive' : 'text-success'}`}>
                      {c.bias_flag ? 'Bias Flag Active' : 'No Bias Flag'}
                    </span>
                  </div>
                  {c.bias_flag && <p className="text-muted-foreground">{c.bias_flag_reason || 'Flagged for review'}</p>}
                </div>
              ))}
            </div>
          </div>
        )}

        {(!left || !right) && (
          <p className="text-center text-sm text-muted-foreground py-6">Select both candidates above to see the comparison.</p>
        )}
      </DialogContent>
    </Dialog>
  );
}