import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { db } from '@/api/supabaseData';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { ClipboardList, CheckCircle2, XCircle, Clock, MessageSquare, Plus, ChevronRight, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';

const STATUS_CONFIG = {
  'Pending Review': { color: 'bg-warning/10 text-warning', icon: Clock },
  'Approved':       { color: 'bg-success/10 text-success', icon: CheckCircle2 },
  'Rejected':       { color: 'bg-destructive/10 text-destructive', icon: XCircle },
  'Changes Requested': { color: 'bg-info/10 text-info', icon: MessageSquare },
};

function StatusBadge({ status }) {
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG['Pending Review'];
  const Icon = cfg.icon;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${cfg.color}`}>
      <Icon className="w-3 h-3" />{status}
    </span>
  );
}

export default function ReportApprovalPanel({ metrics, period, dept, candidates, alerts }) {
  const queryClient = useQueryClient();
  const [submitOpen, setSubmitOpen] = useState(false);
  const [approveOpen, setApproveOpen] = useState(null); // holds report object
  const [submitForm, setSubmitForm] = useState({ title: '', submitted_by: '' });
  const [approvalForm, setApprovalForm] = useState({ approval_status: 'Approved', approved_by: '', approval_notes: '' });

  const { data: reports = [] } = useQuery({
    queryKey: ['bias-reports'],
    queryFn: () => db.entities.BiasReport.list('-created_date', 20),
  });

  const createMutation = useMutation({
    mutationFn: (data) => db.entities.BiasReport.create(data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['bias-reports'] }); setSubmitOpen(false); toast.success('Report submitted for approval'); },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => db.entities.BiasReport.update(id, data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['bias-reports'] }); setApproveOpen(null); toast.success('Approval status updated'); },
  });

  const handleSubmit = () => {
    if (!submitForm.title || !submitForm.submitted_by) { toast.error('Please fill in all fields'); return; }
    const complianceScore = metrics.length ? Math.round((metrics.filter(m => m.status === 'Compliant').length / metrics.length) * 100) : null;
    const summary = `Compliance report for ${period}${dept !== 'All' ? ` (${dept})` : ''}. Analyzed ${candidates.length} candidates. Screening summary: ${complianceScore === null ? 'Insufficient data' : `${complianceScore}% of calculated indicators above threshold`}. Indicators below threshold: ${metrics.filter(m => m.status === 'Non-Compliant').length}. Active alerts: ${alerts.filter(a => a.status === 'Active').length}.`;
    createMutation.mutate({
      title: submitForm.title,
      period,
      department: dept,
      compliance_score: complianceScore,
      violations_count: metrics.filter(m => m.status === 'Non-Compliant').length,
      candidates_analyzed: candidates.length,
      summary,
      approval_status: 'Pending Review',
      submitted_by: submitForm.submitted_by,
    });
  };

  const handleApprovalUpdate = () => {
    if (!approvalForm.approved_by) { toast.error('Please enter your name'); return; }
    updateMutation.mutate({
      id: approveOpen.id,
      data: {
        approval_status: approvalForm.approval_status,
        approved_by: approvalForm.approved_by,
        approval_notes: approvalForm.approval_notes,
        approval_date: new Date().toISOString(),
      },
    });
  };

  const pendingCount = reports.filter(r => r.approval_status === 'Pending Review').length;

  return (
    <div className="bg-card border border-border rounded-xl p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <ClipboardList className="w-4 h-4 text-primary" />
          <h3 className="text-sm font-semibold text-foreground">Report Approvals</h3>
          {pendingCount > 0 && (
            <span className="bg-warning/20 text-warning text-xs px-2 py-0.5 rounded-full font-medium flex items-center gap-1">
              <AlertTriangle className="w-2.5 h-2.5" />{pendingCount} pending
            </span>
          )}
        </div>
        <Button size="sm" variant="outline" className="text-xs h-7" onClick={() => setSubmitOpen(true)}>
          <Plus className="w-3 h-3 mr-1" /> Submit for Approval
        </Button>
      </div>

      {reports.length === 0 ? (
        <div className="text-center py-8">
          <ClipboardList className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
          <p className="text-sm text-muted-foreground">No reports submitted yet.</p>
          <p className="text-xs text-muted-foreground mt-1">Submit a report above to begin the manager sign-off workflow.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {reports.map((r) => (
            <div key={r.id} className="flex items-center justify-between p-3 bg-secondary/30 rounded-lg border border-border/50 hover:bg-secondary/50 transition-colors">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-sm font-medium text-foreground truncate">{r.title}</p>
                  <StatusBadge status={r.approval_status} />
                </div>
                <div className="flex items-center gap-3 mt-0.5 text-xs text-muted-foreground">
                  <span>{r.period}{r.department && r.department !== 'All' ? ` · ${r.department}` : ''}</span>
                  {r.compliance_score != null && <span>Score: <span className={r.compliance_score >= 80 ? 'text-success' : r.compliance_score >= 60 ? 'text-warning' : 'text-destructive'}>{r.compliance_score}%</span></span>}
                  {r.submitted_by && <span>By: {r.submitted_by}</span>}
                  {r.approval_date && <span>· {format(new Date(r.approval_date), 'MMM d, yyyy')}</span>}
                </div>
                {r.approval_notes && (
                  <p className="text-xs text-muted-foreground mt-1 italic truncate">"{r.approval_notes}"</p>
                )}
              </div>
              <button
                onClick={() => { setApproveOpen(r); setApprovalForm({ approval_status: r.approval_status || 'Approved', approved_by: r.approved_by || '', approval_notes: r.approval_notes || '' }); }}
                className="ml-3 flex items-center gap-1 text-xs text-primary hover:text-primary/80 transition-colors flex-shrink-0"
              >
                Review <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Submit Dialog */}
      <Dialog open={submitOpen} onOpenChange={setSubmitOpen}>
        <DialogContent className="bg-card border-border max-w-sm">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><ClipboardList className="w-4 h-4 text-primary" /> Submit Report for Approval</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <Label className="text-xs text-muted-foreground">Report Title</Label>
              <Input className="mt-1 h-8 text-sm bg-secondary border-border" placeholder={`Bias Report — ${period}`}
                value={submitForm.title} onChange={e => setSubmitForm(p => ({ ...p, title: e.target.value }))} />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Your Name / Email</Label>
              <Input className="mt-1 h-8 text-sm bg-secondary border-border" placeholder="hr@company.com"
                value={submitForm.submitted_by} onChange={e => setSubmitForm(p => ({ ...p, submitted_by: e.target.value }))} />
            </div>
            <div className="bg-secondary/50 rounded-lg p-3 text-xs space-y-1 text-muted-foreground">
              <p><span className="text-foreground font-medium">Period:</span> {period}</p>
              <p><span className="text-foreground font-medium">Scope:</span> {dept}</p>
              <p><span className="text-foreground font-medium">Candidates:</span> {candidates.length}</p>
              <p><span className="text-foreground font-medium">Screening Summary:</span> {metrics.length ? `${Math.round((metrics.filter(m => m.status === 'Compliant').length / metrics.length) * 100)}%` : 'Insufficient data'}</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setSubmitOpen(false)}>Cancel</Button>
            <Button size="sm" onClick={handleSubmit} disabled={createMutation.isPending}>Submit</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Approval Dialog */}
      {approveOpen && (
        <Dialog open={!!approveOpen} onOpenChange={() => setApproveOpen(null)}>
          <DialogContent className="bg-card border-border max-w-md">
            <DialogHeader><DialogTitle className="flex items-center gap-2"><ClipboardList className="w-4 h-4 text-primary" /> Manager Sign-off</DialogTitle></DialogHeader>
            <div className="space-y-4 py-2">
              <div className="bg-secondary/40 rounded-lg p-3 text-xs space-y-1.5">
                <p className="font-semibold text-sm text-foreground">{approveOpen.title}</p>
                <p className="text-muted-foreground">{approveOpen.summary}</p>
                <div className="flex items-center gap-2 mt-2">
                  <StatusBadge status={approveOpen.approval_status} />
                  {approveOpen.submitted_by && <span className="text-muted-foreground">Submitted by: {approveOpen.submitted_by}</span>}
                </div>
              </div>

              <div>
                <Label className="text-xs text-muted-foreground">Decision</Label>
                <div className="grid grid-cols-2 gap-2 mt-2">
                  {['Approved', 'Rejected', 'Changes Requested', 'Pending Review'].map(s => {
                    const cfg = STATUS_CONFIG[s];
                    return (
                      <button key={s} onClick={() => setApprovalForm(p => ({ ...p, approval_status: s }))}
                        className={`flex items-center gap-2 p-2.5 rounded-lg border text-xs font-medium transition-colors ${approvalForm.approval_status === s ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-secondary text-muted-foreground hover:border-primary/40'}`}>
                        <cfg.icon className="w-3.5 h-3.5" />{s}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <Label className="text-xs text-muted-foreground">Manager Name / Email *</Label>
                <Input className="mt-1 h-8 text-sm bg-secondary border-border" placeholder="manager@company.com"
                  value={approvalForm.approved_by} onChange={e => setApprovalForm(p => ({ ...p, approved_by: e.target.value }))} />
              </div>

              <div>
                <Label className="text-xs text-muted-foreground">Notes (optional)</Label>
                <textarea
                  className="mt-1 w-full h-20 rounded-md border border-input bg-secondary px-3 py-2 text-sm resize-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  placeholder="Add feedback or sign-off notes..."
                  value={approvalForm.approval_notes}
                  onChange={e => setApprovalForm(p => ({ ...p, approval_notes: e.target.value }))}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" size="sm" onClick={() => setApproveOpen(null)}>Cancel</Button>
              <Button size="sm" onClick={handleApprovalUpdate} disabled={updateMutation.isPending}>Save Decision</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}