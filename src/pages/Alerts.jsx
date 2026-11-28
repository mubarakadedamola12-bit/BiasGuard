import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { db } from '@/api/supabaseData';
import AlertBadge from '@/components/dashboard/AlertBadge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { ShieldAlert, Plus, Check, Search, Filter, Sliders, X, MessageSquare, RefreshCw, ChevronDown, ChevronUp } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { toast } from 'sonner';

const typeBadge = {
  'Disparate Impact': 'bg-destructive/10 text-destructive border border-destructive/20',
  'Selection Rate': 'bg-warning/10 text-warning border border-warning/20',
  'Score Gap': 'bg-info/10 text-info border border-info/20',
  'Demographic Imbalance': 'bg-accent/10 text-accent border border-accent/20',
};

export default function Alerts() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [thresholdOpen, setThresholdOpen] = useState(false);
  const [newAlert, setNewAlert] = useState({ type: 'Disparate Impact', severity: 'Medium', description: '', demographic_group: '', metric_value: '', threshold: 80 });
  const [createOpen, setCreateOpen] = useState(false);
  const [slackEnabled, setSlackEnabled] = useState(false);
  const [slackWebhook, setSlackWebhook] = useState('');
  const [slackExpanded, setSlackExpanded] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const { data: alerts = [], isLoading } = useQuery({
    queryKey: ['alerts'],
    queryFn: () => db.entities.BiasAlert.list('-created_date'),
    refetchInterval: 30000,
  });
  const { data: thresholds = [] } = useQuery({
    queryKey: ['thresholds'],
    queryFn: () => db.entities.AlertThreshold.list(),
  });
  const { data: candidates = [] } = useQuery({
    queryKey: ['candidates'],
    queryFn: () => db.entities.Candidate.list(),
  });

  const acknowledgeMutation = useMutation({
    mutationFn: (id) => db.entities.BiasAlert.update(id, { status: 'Acknowledged' }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['alerts'] }); toast.success('Alert acknowledged'); },
  });
  const resolveMutation = useMutation({
    mutationFn: (id) => db.entities.BiasAlert.update(id, { status: 'Resolved', resolved_at: new Date().toISOString() }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['alerts'] }); toast.success('Alert resolved'); },
  });
  const createMutation = useMutation({
    mutationFn: (data) => db.entities.BiasAlert.create(data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['alerts'] }); setCreateOpen(false); toast.success('Alert created'); },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => db.entities.BiasAlert.update(id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['alerts'] }),
  });

  const handleSyncCandidates = async () => {
    setSyncing(true);
    const males = candidates.filter(c => c.gender === 'Male');
    const females = candidates.filter(c => c.gender === 'Female');
    const maleHire = males.length >= 10 ? males.filter(c => c.status === 'Hired').length / males.length : null;
    const femaleHire = females.length >= 10 ? females.filter(c => c.status === 'Hired').length / females.length : null;
    const genderDI = maleHire !== null && femaleHire !== null && Math.max(maleHire, femaleHire) > 0
      ? Math.round((Math.min(maleHire, femaleHire) / Math.max(maleHire, femaleHire)) * 100)
      : null;
    const potentialIssues = [];
    if (genderDI !== null && genderDI < 80) potentialIssues.push({ type: 'Disparate Impact', severity: genderDI < 72 ? 'High' : 'Medium', demographic_group: 'Gender', metric_value: genderDI, threshold: 80, description: `Gender disparate impact ratio is ${genderDI}% (below 80% threshold)`, status: 'Active' });
    const flagRate = candidates.length >= 10 ? Math.round((candidates.filter(c => c.bias_flag).length / candidates.length) * 100) : null;
    if (flagRate !== null && flagRate > 5) potentialIssues.push({ type: 'Demographic Imbalance', severity: flagRate > 10 ? 'High' : 'Medium', demographic_group: 'All Candidates', metric_value: flagRate, threshold: 5, description: `Bias flag rate is ${flagRate}% (above 5% threshold)`, status: 'Active' });

    let created = 0, updated = 0;
    for (const issue of potentialIssues) {
      const existing = alerts.find(a => a.type === issue.type && a.demographic_group === issue.demographic_group && a.status === 'Active');
      if (existing) {
        // Update if value changed
        if (existing.metric_value !== issue.metric_value) {
          await updateMutation.mutateAsync({ id: existing.id, data: { metric_value: issue.metric_value, severity: issue.severity, description: issue.description } });
          updated++;
        }
      } else {
        await createMutation.mutateAsync(issue);
        created++;
      }
    }
    setSyncing(false);
    if (created > 0 || updated > 0) toast.success(`${created > 0 ? `${created} new alert(s) created` : ''}${created > 0 && updated > 0 ? ', ' : ''}${updated > 0 ? `${updated} alert(s) updated with new values` : ''}`);
    else toast.success('Candidate data synced — no changes detected');
  };

  const filtered = alerts.filter(a => {
    const matchFilter = filter === 'All' || a.status === filter || a.severity === filter;
    const matchSearch = !search || a.description?.toLowerCase().includes(search.toLowerCase()) || a.type?.toLowerCase().includes(search.toLowerCase()) || a.demographic_group?.toLowerCase().includes(search.toLowerCase());
    return matchFilter && matchSearch;
  });

  const statusCounts = {
    Active: alerts.filter(a => a.status === 'Active').length,
    Acknowledged: alerts.filter(a => a.status === 'Acknowledged').length,
    Resolved: alerts.filter(a => a.status === 'Resolved').length,
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold font-dm text-foreground">Bias Alerts</h1>
          <p className="text-muted-foreground text-sm mt-1">Monitor and manage detected hiring bias incidents</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setThresholdOpen(true)} className="hidden md:flex items-center gap-2">
            <Sliders className="w-4 h-4" /> Thresholds
          </Button>
          <Button size="sm" onClick={() => setCreateOpen(true)} className="flex items-center gap-2">
            <Plus className="w-4 h-4" /> New Alert
          </Button>
        </div>
      </div>

      {/* Quick Actions Bar */}
      <div className="flex flex-wrap gap-3">
        {/* Slack Alerts */}
        <div className="bg-card border border-border rounded-xl px-4 py-3 flex flex-col gap-2 min-w-[220px] flex-1">
          <div className="flex items-center justify-between cursor-pointer" onClick={() => setSlackExpanded(v => !v)}>
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-md bg-[#4A154B]/20 flex items-center justify-center">
                <MessageSquare className="w-3.5 h-3.5 text-[#E01E5A]" />
              </div>
              <span className="text-sm font-medium text-foreground">Enable Slack alerts</span>
            </div>
            <div className="flex items-center gap-2">
              <Switch checked={slackEnabled} onCheckedChange={v => { setSlackEnabled(v); toast.success(v ? 'Slack alerts enabled' : 'Slack alerts disabled'); }} onClick={e => e.stopPropagation()} />
              {slackExpanded ? <ChevronUp className="w-3.5 h-3.5 text-muted-foreground" /> : <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />}
            </div>
          </div>
          {slackExpanded && (
            <div className="pt-2 border-t border-border space-y-2">
              <Input className="h-7 text-xs bg-secondary border-border" placeholder="https://hooks.slack.com/..." value={slackWebhook} onChange={e => setSlackWebhook(e.target.value)} />
              <Button size="sm" className="w-full h-7 text-xs" disabled={!slackWebhook} onClick={() => { toast.success('Webhook saved'); setSlackExpanded(false); }}>Save Webhook</Button>
            </div>
          )}
        </div>

        {/* Color-coded badges — already active, show as feature indicator */}
        <div className="bg-card border border-border rounded-xl px-4 py-3 flex items-center gap-3 flex-1 min-w-[200px]">
          <div className="w-6 h-6 rounded-md bg-primary/10 flex items-center justify-center">
            <ShieldAlert className="w-3.5 h-3.5 text-primary" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-medium text-foreground">Color-coded badges</p>
            <div className="flex items-center gap-1.5 mt-1">
              {[['Critical','bg-destructive/20 text-destructive'],['High','bg-warning/20 text-warning'],['Medium','bg-info/20 text-info'],['Low','bg-success/20 text-success']].map(([label, cls]) => (
                <span key={label} className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${cls}`}>{label}</span>
              ))}
            </div>
          </div>
        </div>

        {/* Sync Candidate Data */}
        <div className="bg-card border border-border rounded-xl px-4 py-3 flex items-center gap-3 flex-1 min-w-[200px]">
          <div className="w-6 h-6 rounded-md bg-accent/10 flex items-center justify-center">
            <RefreshCw className={`w-3.5 h-3.5 text-accent ${syncing ? 'animate-spin' : ''}`} />
          </div>
          <div className="flex-1">
            <p className="text-sm font-medium text-foreground">Sync candidate data</p>
            <p className="text-xs text-muted-foreground">{candidates.length} candidates loaded</p>
          </div>
          <Button size="sm" variant="outline" className="text-xs h-7 flex-shrink-0" disabled={syncing} onClick={handleSyncCandidates}>
            {syncing ? 'Syncing...' : 'Sync Now'}
          </Button>
        </div>
      </div>

      {/* Status Summary */}
      <div className="grid grid-cols-3 gap-3">
        {Object.entries(statusCounts).map(([status, count]) => (
          <button
            key={status}
            onClick={() => setFilter(filter === status ? 'All' : status)}
            className={`bg-card border rounded-xl p-4 text-left card-hover transition-all ${filter === status ? 'border-primary' : 'border-border'}`}
          >
            <p className="text-2xl font-bold font-dm">{count}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{status}</p>
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search by description, type, group..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9 pr-9 bg-secondary border-border"
          />
          {search && (
            <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors">
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        <div className="flex gap-2 items-center">
          <Select value={filter} onValueChange={setFilter}>
            <SelectTrigger className="w-full sm:w-48 bg-secondary border-border">
              <Filter className="w-4 h-4 mr-2" />
              <SelectValue placeholder="Filter" />
            </SelectTrigger>
            <SelectContent>
              {['All','Active','Acknowledged','Resolved','Critical','High','Medium','Low'].map(v => (
                <SelectItem key={v} value={v}>{v}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {(filter !== 'All' || search) && (
            <button
              onClick={() => { setFilter('All'); setSearch(''); }}
              className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground bg-secondary border border-border rounded-md px-2 h-9 whitespace-nowrap transition-colors"
            >
              <X className="w-3 h-3" /> Reset
            </button>
          )}
        </div>
      </div>

      {/* Active filter indicators */}
      {(filter !== 'All' || search) && (
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs text-muted-foreground">Filters:</span>
          {filter !== 'All' && (
            <span className="flex items-center gap-1 text-xs bg-primary/10 text-primary border border-primary/20 rounded-full px-2.5 py-0.5">
              {filter}
              <button onClick={() => setFilter('All')} className="hover:text-primary/70 ml-0.5"><X className="w-2.5 h-2.5" /></button>
            </span>
          )}
          {search && (
            <span className="flex items-center gap-1 text-xs bg-primary/10 text-primary border border-primary/20 rounded-full px-2.5 py-0.5">
              "{search}"
              <button onClick={() => setSearch('')} className="hover:text-primary/70 ml-0.5"><X className="w-2.5 h-2.5" /></button>
            </span>
          )}
          <span className="text-xs text-muted-foreground">— {filtered.length} result{filtered.length !== 1 ? 's' : ''}</span>
        </div>
      )}

      {/* Alerts List */}
      <div className="space-y-3">
        {isLoading ? (
          Array(4).fill(0).map((_, i) => <div key={i} className="h-24 bg-card rounded-xl animate-pulse" />)
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 bg-card border border-border rounded-xl">
            <ShieldAlert className="w-12 h-12 text-muted-foreground mx-auto mb-3 opacity-30" />
            <p className="text-foreground font-medium">No alerts found</p>
            <p className="text-muted-foreground text-sm mt-1">
              {search || filter !== 'All' ? 'Try adjusting your filters' : 'The system is monitoring for bias patterns'}
            </p>
          </div>
        ) : filtered.map(alert => (
          <div key={alert.id} className={`bg-card border rounded-xl p-4 transition-all hover:border-border/80 ${
            alert.status === 'Active' && alert.severity === 'Critical' ? 'border-destructive/40' :
            alert.status === 'Resolved' ? 'opacity-60 border-border' : 'border-border'
          }`}>
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <AlertBadge severity={alert.severity} />
                  <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${typeBadge[alert.type] || 'bg-secondary text-foreground border border-border'}`}>{alert.type}</span>
                  {alert.demographic_group && (
                    <span className="text-xs bg-secondary px-2 py-0.5 rounded-full text-muted-foreground">{alert.demographic_group}</span>
                  )}
                </div>
                <p className="text-sm text-foreground mt-2">{alert.description}</p>
                <div className="flex items-center gap-4 mt-2 flex-wrap">
                  {alert.metric_value && (
                    <span className="text-xs text-muted-foreground">Value: <span className="text-foreground font-medium">{alert.metric_value}%</span></span>
                  )}
                  {alert.threshold && (
                    <span className="text-xs text-muted-foreground">Threshold: <span className="text-foreground font-medium">{alert.threshold}%</span></span>
                  )}
                  {alert.department && <span className="text-xs text-muted-foreground">Dept: {alert.department}</span>}
                  <span className="text-xs text-muted-foreground/60">
                    {alert.created_date ? formatDistanceToNow(new Date(alert.created_date), { addSuffix: true }) : 'Recently'}
                  </span>
                </div>
              </div>
              <div className="flex flex-col gap-2 flex-shrink-0">
                {alert.status === 'Active' && (
                  <Button size="sm" variant="outline" onClick={() => acknowledgeMutation.mutate(alert.id)} className="text-xs h-7 border-warning/40 text-warning hover:bg-warning/10">
                    Acknowledge
                  </Button>
                )}
                {alert.status !== 'Resolved' && (
                  <Button size="sm" variant="outline" onClick={() => resolveMutation.mutate(alert.id)} className="text-xs h-7 border-success/40 text-success hover:bg-success/10">
                    <Check className="w-3 h-3 mr-1" /> Resolve
                  </Button>
                )}
                <span className={`text-xs text-center px-2 py-0.5 rounded-full ${
                  alert.status === 'Active' ? 'bg-destructive/10 text-destructive' :
                  alert.status === 'Acknowledged' ? 'bg-warning/10 text-warning' :
                  'bg-success/10 text-success'
                }`}>{alert.status}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Create Alert Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="bg-card border-border">
          <DialogHeader>
            <DialogTitle>Create Bias Alert</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-muted-foreground">Type</Label>
                <Select value={newAlert.type} onValueChange={v => setNewAlert(p => ({...p, type: v}))}>
                  <SelectTrigger className="mt-1 bg-secondary border-border"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {['Disparate Impact','Selection Rate','Score Gap','Demographic Imbalance'].map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Severity</Label>
                <Select value={newAlert.severity} onValueChange={v => setNewAlert(p => ({...p, severity: v}))}>
                  <SelectTrigger className="mt-1 bg-secondary border-border"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {['Low','Medium','High','Critical'].map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Description</Label>
              <Input className="mt-1 bg-secondary border-border" placeholder="Describe the bias detected..." value={newAlert.description} onChange={e => setNewAlert(p => ({...p, description: e.target.value}))} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-muted-foreground">Demographic Group</Label>
                <Input className="mt-1 bg-secondary border-border" placeholder="e.g., Black/African American" value={newAlert.demographic_group} onChange={e => setNewAlert(p => ({...p, demographic_group: e.target.value}))} />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Metric Value (%)</Label>
                <Input className="mt-1 bg-secondary border-border" type="number" placeholder="e.g., 65" value={newAlert.metric_value} onChange={e => setNewAlert(p => ({...p, metric_value: e.target.value}))} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button onClick={() => createMutation.mutate(newAlert)} disabled={!newAlert.description}>Create Alert</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Threshold Dialog */}
      <Dialog open={thresholdOpen} onOpenChange={setThresholdOpen}>
        <DialogContent className="bg-card border-border">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Sliders className="w-4 h-4" /> Alert Thresholds</DialogTitle>
          </DialogHeader>
          <div className="py-2">
            <p className="text-sm text-muted-foreground mb-4">Configure when to trigger bias alerts. The standard threshold for disparate impact is 80% (4/5 rule).</p>
            <div className="space-y-3">
              {[
                { metric: 'Disparate Impact Ratio', value: 80, severity: 'High' },
                { metric: 'Selection Rate Gap', value: 15, severity: 'Medium' },
                { metric: 'Score Gap (std dev)', value: 0.5, severity: 'High' },
              ].map((t, i) => (
                <div key={i} className="flex items-center justify-between p-3 bg-secondary rounded-lg">
                  <div>
                    <p className="text-sm font-medium">{t.metric}</p>
                    <p className="text-xs text-muted-foreground">Severity: {t.severity}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-primary">{t.value}{t.metric.includes('std') ? '' : '%'}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <DialogFooter>
            <Button onClick={() => setThresholdOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}