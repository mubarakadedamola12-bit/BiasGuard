import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { db } from '@/api/supabaseData';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { FileText, Download, BarChart2, Users, Shield, TrendingUp, Zap, Loader2, CheckCircle, MessageSquare, LayoutDashboard, Mail, ChevronDown, ChevronUp, ClipboardList, Send, Camera } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import BiasReportDocument from '@/components/reports/BiasReportDocument';
import DashboardSnapshotPDF from '@/components/reports/DashboardSnapshotPDF';
import ReportApprovalPanel from '@/components/reports/ReportApprovalPanel';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, PieChart, Pie, Cell, Legend, LineChart, Line, ReferenceLine } from 'recharts';
import { toast } from 'sonner';

const PIE_COLORS = ['hsl(var(--chart-1))','hsl(var(--chart-2))','hsl(var(--chart-3))','hsl(var(--chart-4))','hsl(var(--chart-5))'];

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-card border border-border rounded-lg p-3 shadow-xl">
      <p className="text-xs font-medium text-foreground mb-1">{label}</p>
      {payload.map((e, i) => <p key={i} className="text-xs" style={{ color: e.color }}>{e.name}: {e.value}%</p>)}
    </div>
  );
};

const PieTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const { name, value, payload: entry } = payload[0];
  return (
    <div className="bg-card border border-border rounded-lg px-3 py-2 shadow-xl">
      <p className="text-xs font-semibold text-foreground">{name}</p>
      <p className="text-xs text-muted-foreground mt-0.5">
        Count: <span className="text-foreground font-medium">{value}</span>
      </p>
      <p className="text-xs text-muted-foreground">
        Share: <span className="text-foreground font-medium">{entry.percent ? `${(entry.percent * 100).toFixed(1)}%` : ''}</span>
      </p>
    </div>
  );
};

function computeBiasMetrics(candidates) {
  if (!candidates.length) return [];
  const results = [];

  // Suppress small groups in aggregate screening metrics.
  const MIN_GROUP_SIZE = 10;
  const selectionRatio = (groups) => {
    const rates = groups
      .filter(group => group.length >= MIN_GROUP_SIZE)
      .map(group => group.filter(c => c.status === 'Hired').length / group.length);
    if (rates.length < 2) return null;
    const highest = Math.max(...rates);
    return highest > 0 ? Math.round((Math.min(...rates) / highest) * 100) : null;
  };

  const genderGroups = ['Male', 'Female', 'Non-binary'].map(gender =>
    candidates.filter(c => c.gender === gender)
  );
  const genderDI = selectionRatio(genderGroups);
  if (genderDI !== null) results.push({
    metric: 'Selection Rate Ratio',
    group: 'Gender',
    value: `${genderDI}%`,
    threshold: '≥80% screening reference',
    raw: genderDI,
    thresholdNum: 80,
    status: genderDI >= 80 ? 'Compliant' : genderDI >= 72 ? 'Warning' : 'Non-Compliant',
  });

  const ethnicityGroups = ['White', 'Black/African American', 'Hispanic/Latino', 'Asian', 'Native American', 'Pacific Islander', 'Two or more races']
    .map(ethnicity => candidates.filter(c => c.ethnicity === ethnicity));
  const males = candidates.filter(c => c.gender === 'Male');
  const females = candidates.filter(c => c.gender === 'Female');
  const ethDI = selectionRatio(ethnicityGroups);
  if (ethDI !== null) results.push({
    metric: 'Selection Rate Ratio',
    group: 'Ethnicity',
    value: `${ethDI}%`,
    threshold: '≥80% screening reference',
    raw: ethDI,
    thresholdNum: 80,
    status: ethDI >= 80 ? 'Compliant' : ethDI >= 72 ? 'Warning' : 'Non-Compliant',
  });

  // Score gap (gender)
  const maleScores = males.filter(c => c.assessment_score).map(c => c.assessment_score);
  const femaleScores = females.filter(c => c.assessment_score).map(c => c.assessment_score);
  if (maleScores.length >= MIN_GROUP_SIZE && femaleScores.length >= MIN_GROUP_SIZE) {
    const mAvg = maleScores.reduce((a, b) => a + b, 0) / maleScores.length;
    const fAvg = femaleScores.reduce((a, b) => a + b, 0) / femaleScores.length;
    const gap = Math.abs(mAvg - fAvg).toFixed(1);
    const gapNum = parseFloat(gap);
    results.push({ metric: 'Score Gap', group: 'Gender (Assess.)', value: `${gap} pts`, threshold: '≤5 pts', raw: gapNum, thresholdNum: 5, status: gapNum <= 5 ? 'Compliant' : gapNum <= 10 ? 'Warning' : 'Non-Compliant', lowerIsBetter: true });
  }

  // Flagged rate
  if (candidates.length >= MIN_GROUP_SIZE) {
    const flagged = candidates.filter(c => c.bias_flag).length;
    const flagRate = Math.round((flagged / candidates.length) * 100);
    results.push({ metric: 'Flagged Record Share', group: 'All Candidates', value: `${flagRate}%`, threshold: '≤5% review reference', raw: flagRate, thresholdNum: 5, status: flagRate <= 5 ? 'Compliant' : flagRate <= 10 ? 'Warning' : 'Non-Compliant', lowerIsBetter: true });
  }

  return results;
}

export default function Reports() {
  const queryClient = useQueryClient();
  const [period, setPeriod] = useState('Q1 2026');
  const [dept, setDept] = useState('All');
  const [generating, setGenerating] = useState(false);
  const [detecting, setDetecting] = useState(false);
  const [detected, setDetected] = useState(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [snapshotOpen, setSnapshotOpen] = useState(false);
  const [exportTemplateOpen, setExportTemplateOpen] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState('full');

  // Quick Actions state
  const [slackEnabled, setSlackEnabled] = useState(false);
  const [slackWebhook, setSlackWebhook] = useState('');
  const [slackExpanded, setSlackExpanded] = useState(false);
  const [emailEnabled, setEmailEnabled] = useState(false);
  const [emailAddress, setEmailAddress] = useState('');
  const [emailFrequency, setEmailFrequency] = useState('weekly');
  const [emailExpanded, setEmailExpanded] = useState(false);
  const [widgetsAdded, setWidgetsAdded] = useState(false);
  const [sendingDigest, setSendingDigest] = useState(false);

  const { data: candidates = [] } = useQuery({ queryKey: ['candidates'], queryFn: () => db.entities.Candidate.list() });
  const { data: alerts = [] } = useQuery({ queryKey: ['alerts'], queryFn: () => db.entities.BiasAlert.list() });

  const filteredCandidates = dept === 'All' ? candidates : candidates.filter(c => c.department === dept);
  const metrics = computeBiasMetrics(filteredCandidates);

  const createAlertMutation = useMutation({
    mutationFn: (alertData) => db.entities.BiasAlert.create(alertData),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['alerts'] }),
  });

  const updateAlertMutation = useMutation({
    mutationFn: ({ id, data }) => db.entities.BiasAlert.update(id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['alerts'] }),
  });

  const handleDetectAndAlert = async () => {
    setDetecting(true);
    const issues = metrics.filter(m => m.status !== 'Compliant');
    let created = 0, updated = 0;
    for (const issue of issues) {
      const alertType = issue.metric === 'Disparate Impact' ? 'Disparate Impact' : issue.metric === 'Score Gap' ? 'Score Gap' : 'Demographic Imbalance';
      const severity = issue.status === 'Non-Compliant' ? 'High' : 'Medium';
      const description = `${issue.metric} for ${issue.group}: ${issue.value} (threshold: ${issue.threshold}) — detected from ${filteredCandidates.length} candidates`;
      const existing = alerts.find(a => a.type === alertType && a.demographic_group === issue.group && a.status === 'Active');
      if (existing) {
        if (existing.metric_value !== issue.raw) {
          await updateAlertMutation.mutateAsync({ id: existing.id, data: { metric_value: issue.raw, severity, description } });
          updated++;
        }
      } else {
        await createAlertMutation.mutateAsync({ type: alertType, severity, demographic_group: issue.group, metric_name: issue.metric, metric_value: issue.raw, threshold: issue.thresholdNum, description, status: 'Active', department: dept !== 'All' ? dept : undefined });
        created++;
      }
    }
    setDetecting(false);
    setDetected(created + updated);
    if (created > 0 || updated > 0) toast.success(`${created > 0 ? `${created} new alert(s) created` : ''}${created > 0 && updated > 0 ? ', ' : ''}${updated > 0 ? `${updated} updated with new values` : ''}`);
    else toast.success(issues.length > 0 ? 'All violations already up to date' : 'All metrics compliant — no alerts needed');
  };

  const exportTemplates = {
    full: { label: 'Full Compliance Report', headers: ['Metric','Group','Value','Threshold','Status'], rows: (m) => [m.metric, m.group, m.value, m.threshold, m.status] },
    summary: { label: 'Executive Summary', headers: ['Metric','Status','Risk'], rows: (m) => [m.metric, m.status, m.status === 'Non-Compliant' ? 'High' : m.status === 'Warning' ? 'Medium' : 'Low'] },
    violations: { label: 'Violations Only', headers: ['Metric','Group','Value','Threshold'], rows: null, filter: (m) => m.status !== 'Compliant' },
    demographics: { label: 'Demographics Breakdown', headers: ['Metric','Group','Value','Threshold','Status'], rows: (m) => [m.metric, m.group, m.value, m.threshold, m.status], filter: (m) => m.metric === 'Disparate Impact' },
  };

  const handleExportCSV = () => {
    const tmpl = exportTemplates[selectedTemplate];
    setGenerating(true);
    setExportTemplateOpen(false);
    setTimeout(() => {
      let data = metrics;
      if (tmpl.filter) data = data.filter(tmpl.filter);
      const rowFn = tmpl.rows || exportTemplates.full.rows;
      const headers = tmpl.headers;
      const rows = data.map(rowFn);
      const csv = [headers.join(','), ...rows.map(r => r.map(v => `"${v}"`).join(','))].join('\n');
      const blob = new Blob([csv], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = `BiasGuard_${tmpl.label.replace(/ /g,'_')}_${period}.csv`; a.click();
      URL.revokeObjectURL(url);
      setGenerating(false);
      toast.success(`"${tmpl.label}" exported`);
    }, 600);
  };

  // Trend data — group candidates by applied month (last 6 months)
  const trendData = (() => {
    const now = new Date();
    const months = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
      return { label: d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }), year: d.getFullYear(), month: d.getMonth() };
    });
    return months.map(({ label, year, month }) => {
      const mc = candidates.filter(c => {
        if (!c.applied_date) return false;
        const d = new Date(c.applied_date);
        return d.getFullYear() === year && d.getMonth() === month;
      });
      const hired = mc.filter(c => c.status === 'Hired').length;
      const total = mc.length || 1;
      const females = mc.filter(c => c.gender === 'Female');
      const males = mc.filter(c => c.gender === 'Male');
      const fHire = females.length ? females.filter(c => c.status === 'Hired').length / females.length : 0;
      const mHire = males.length ? males.filter(c => c.status === 'Hired').length / males.length : 0;
      const di = mHire > 0 ? Math.round((fHire / mHire) * 100) : null;
      return {
        month: label,
        'Hire Rate': Math.round((hired / total) * 100),
        'Disparate Impact': di,
        'Applicants': mc.length,
        'Flagged': mc.filter(c => c.bias_flag).length,
      };
    });
  })();

  // Email digest send handler
  const handleSendDigest = async () => {
    if (!emailAddress) { toast.error('Enter a recipient email first'); setEmailExpanded(true); return; }
    setSendingDigest(true);
    const violations = metrics.filter(m => m.status !== 'Compliant');
    const body = `
BiasGuard Alert Digest — ${period}
Generated: ${new Date().toLocaleDateString()}

SUMMARY
• Candidates analyzed: ${filteredCandidates.length}
• Screening summary: ${metrics.length ? `${Math.round((metrics.filter(m => m.status === 'Compliant').length / metrics.length) * 100)}% of calculated indicators are above the configured threshold` : 'Insufficient data to calculate indicators'}
• Active alerts: ${alerts.filter(a => a.status === 'Active').length}
• Violations: ${violations.length}

${violations.length > 0 ? `VIOLATIONS\n${violations.map(v => `• ${v.metric} (${v.group}): ${v.value} — threshold ${v.threshold}`).join('\n')}` : 'No calculated indicators are currently available; no compliance conclusion can be drawn.'}

This digest was sent automatically by BiasGuard.
    `.trim();
    try {
      await db.integrations.Core.SendEmail({ to: emailAddress, subject: `BiasGuard Compliance Digest — ${period}`, body });
      toast.success(`Digest sent to ${emailAddress}`);
    } catch (error) {
      toast.error(error.message || 'Could not send the digest. Configure the Supabase send-email Edge Function first.');
    } finally {
      setSendingDigest(false);
    }
  };

  // Chart data derived from candidates
  const genderChartData = ['Engineering','Marketing','Finance','Operations','HR'].map(d => {
    const dCands = candidates.filter(c => c.department === d);
    const total = dCands.length || 1;
    return {
      dept: d.slice(0, 3),
      male: Math.round((dCands.filter(c => c.gender === 'Male').length / total) * 100),
      female: Math.round((dCands.filter(c => c.gender === 'Female').length / total) * 100),
      other: Math.round((dCands.filter(c => c.gender === 'Non-binary').length / total) * 100),
    };
  });

  const ethnicityPieDataLive = (() => {
    const groups = {};
    candidates.forEach(c => { if (c.ethnicity && c.ethnicity !== 'Prefer not to say') { const k = c.ethnicity.split('/')[0]; groups[k] = (groups[k] || 0) + 1; }});
    return Object.entries(groups).map(([name, value]) => ({ name, value })).sort((a,b) => b.value - a.value).slice(0,5);
  })();

  const FALLBACK_PIE = [
    { name: 'White', value: 44 }, { name: 'Asian', value: 19 },
    { name: 'Black', value: 18 }, { name: 'Hispanic', value: 15 }, { name: 'Other', value: 4 },
  ];
  const ethnicityPieData = ethnicityPieDataLive.length > 0 ? ethnicityPieDataLive : FALLBACK_PIE;
  const isLivePieData = ethnicityPieDataLive.length > 0;

  const summaryStats = [
    { label: 'Candidates Analyzed', value: filteredCandidates.length, icon: Users, color: 'text-primary' },
    { label: 'Alerts Generated', value: alerts.length, icon: Shield, color: 'text-destructive' },
    { label: 'Compliant Metrics', value: metrics.filter(m => m.status === 'Compliant').length, icon: TrendingUp, color: 'text-success' },
    { label: 'Violations Found', value: metrics.filter(m => m.status === 'Non-Compliant').length, icon: BarChart2, color: 'text-warning' },
  ];

  return (
    <>
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold font-dm">Bias Reports</h1>
          <p className="text-muted-foreground text-sm mt-1">Live analysis of candidate data with automated bias detection</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button variant="outline" onClick={() => setSnapshotOpen(true)} className="flex items-center gap-2 text-sm">
            <Camera className="w-4 h-4" /> Snapshot PDF
          </Button>
          <Button variant="outline" onClick={() => setReportOpen(true)} className="flex items-center gap-2 text-sm">
            <FileText className="w-4 h-4" /> Generate Report
          </Button>
          <Button variant="outline" onClick={() => setExportTemplateOpen(true)} disabled={generating} className="flex items-center gap-2 text-sm">
            <Download className="w-4 h-4" /> {generating ? 'Exporting...' : 'Export CSV'}
          </Button>
          <Button onClick={handleDetectAndAlert} disabled={detecting} className="flex items-center gap-2 text-sm bg-destructive hover:bg-destructive/90">
            {detecting ? <Loader2 className="w-4 h-4 animate-spin" /> : detected !== null ? <CheckCircle className="w-4 h-4" /> : <Zap className="w-4 h-4" />}
            {detecting ? 'Detecting...' : detected !== null ? `${detected} Alerts Sent` : 'Detect & Send Alerts'}
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap bg-card border border-border rounded-xl p-4">
        <div>
          <Label className="text-xs text-muted-foreground">Time Period</Label>
          <Select value={period} onValueChange={setPeriod}>
            <SelectTrigger className="mt-1 w-36 bg-secondary border-border h-8 text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>{['Q1 2026','Q4 2025','Q3 2025','Q2 2025','Full Year 2025'].map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div>
          <Label className="text-xs text-muted-foreground">Department</Label>
          <Select value={dept} onValueChange={setDept}>
            <SelectTrigger className="mt-1 w-40 bg-secondary border-border h-8 text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>{['All','Engineering','Marketing','Finance','Operations','HR','Sales','Legal','Product'].map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="ml-auto flex items-end pb-0.5">
          <p className="text-xs text-muted-foreground">Analyzing <span className="text-foreground font-medium">{filteredCandidates.length}</span> candidates</p>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {/* Slack Notifications */}
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="flex items-center justify-between cursor-pointer" onClick={() => setSlackExpanded(v => !v)}>
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-[#4A154B]/20 flex items-center justify-center">
                <MessageSquare className="w-3.5 h-3.5 text-[#E01E5A]" />
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">Slack Notifications</p>
                <p className="text-xs text-muted-foreground">{slackEnabled ? 'Active' : 'Disabled'}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Switch checked={slackEnabled} onCheckedChange={v => { setSlackEnabled(v); toast.success(v ? 'Slack notifications enabled' : 'Slack notifications disabled'); }} onClick={e => e.stopPropagation()} />
              {slackExpanded ? <ChevronUp className="w-3.5 h-3.5 text-muted-foreground" /> : <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />}
            </div>
          </div>
          {slackExpanded && (
            <div className="mt-3 space-y-2 pt-3 border-t border-border">
              <Label className="text-xs text-muted-foreground">Webhook URL</Label>
              <Input className="h-8 text-xs bg-secondary border-border" placeholder="https://hooks.slack.com/services/..." value={slackWebhook} onChange={e => setSlackWebhook(e.target.value)} />
              <Button size="sm" className="w-full h-7 text-xs" disabled={!slackWebhook} onClick={() => { toast.success('Slack webhook saved'); setSlackExpanded(false); }}>
                Save Webhook
              </Button>
            </div>
          )}
        </div>

        {/* Dashboard Widgets */}
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center">
              <LayoutDashboard className="w-3.5 h-3.5 text-primary" />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">Dashboard Widgets</p>
              <p className="text-xs text-muted-foreground">Summary cards for dashboard</p>
            </div>
          </div>
          <div className="space-y-1.5 mb-3">
            {['Compliance Score', 'Active Alerts', 'Hire Rate by Gender'].map(w => (
              <div key={w} className="flex items-center gap-1.5">
                <CheckCircle className="w-3 h-3 text-success flex-shrink-0" />
                <span className="text-xs text-muted-foreground">{w}</span>
              </div>
            ))}
          </div>
          <Button size="sm" className="w-full h-7 text-xs" variant={widgetsAdded ? 'secondary' : 'default'} onClick={() => { setWidgetsAdded(true); toast.success('Summary widgets added to dashboard'); }}>
            {widgetsAdded ? '✓ Widgets Added' : 'Add to Dashboard'}
          </Button>
        </div>

        {/* Email Alerts */}
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="flex items-center justify-between cursor-pointer" onClick={() => setEmailExpanded(v => !v)}>
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-info/10 flex items-center justify-center">
                <Mail className="w-3.5 h-3.5 text-info" />
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">Automate Email Alerts</p>
                <p className="text-xs text-muted-foreground">{emailEnabled ? `${emailFrequency.charAt(0).toUpperCase() + emailFrequency.slice(1)} digest` : 'Disabled'}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Switch checked={emailEnabled} onCheckedChange={v => { setEmailEnabled(v); toast.success(v ? 'Email alerts enabled' : 'Email alerts disabled'); }} onClick={e => e.stopPropagation()} />
              {emailExpanded ? <ChevronUp className="w-3.5 h-3.5 text-muted-foreground" /> : <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />}
            </div>
          </div>
          {emailExpanded && (
            <div className="mt-3 space-y-2 pt-3 border-t border-border">
              <div>
                <Label className="text-xs text-muted-foreground">Recipient Email</Label>
                <Input className="mt-1 h-8 text-xs bg-secondary border-border" placeholder="hr@company.com" value={emailAddress} onChange={e => setEmailAddress(e.target.value)} />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Frequency</Label>
                <Select value={emailFrequency} onValueChange={setEmailFrequency}>
                  <SelectTrigger className="mt-1 h-8 text-xs bg-secondary border-border"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="daily">Daily</SelectItem>
                    <SelectItem value="weekly">Weekly</SelectItem>
                    <SelectItem value="monthly">Monthly</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex gap-2">
                <Button size="sm" className="flex-1 h-7 text-xs" disabled={!emailAddress} onClick={() => { toast.success(`${emailFrequency} email alerts scheduled to ${emailAddress}`); setEmailExpanded(false); }}>
                  Save Schedule
                </Button>
                <Button size="sm" variant="outline" className="h-7 text-xs px-2" disabled={!emailAddress || sendingDigest} onClick={handleSendDigest}>
                  {sendingDigest ? <Loader2 className="w-3 h-3 animate-spin" /> : <Send className="w-3 h-3" />}
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {summaryStats.map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="bg-card border border-border rounded-xl p-4">
            <Icon className={`w-5 h-5 ${color} mb-2`} />
            <p className="text-2xl font-bold font-dm">{value}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{label}</p>
          </div>
        ))}
      </div>

      {/* Live Compliance Table */}
      <div className="bg-card border border-border rounded-xl p-5">
        <h3 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
          <Shield className="w-4 h-4 text-primary" /> Live Compliance Analysis — {period}
          <span className="ml-1 text-xs text-muted-foreground font-normal">(computed from your actual candidate data)</span>
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-muted-foreground border-b border-border">
                <th className="text-left py-2 pr-4 font-medium">Metric</th>
                <th className="text-left py-2 pr-4 font-medium">Group</th>
                <th className="text-right py-2 pr-4 font-medium">Value</th>
                <th className="text-right py-2 pr-4 font-medium">Threshold</th>
                <th className="text-right py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {metrics.length === 0 ? (
                <tr><td colSpan={5} className="py-8 text-center text-sm text-muted-foreground">Add candidate data to see live analysis</td></tr>
              ) : metrics.map((row, i) => (
                <tr key={i} className="hover:bg-secondary/30 transition-colors">
                  <td className="py-3 pr-4 font-medium text-foreground">{row.metric}</td>
                  <td className="py-3 pr-4 text-muted-foreground">{row.group}</td>
                  <td className="py-3 pr-4 text-right font-mono text-foreground">{row.value}</td>
                  <td className="py-3 pr-4 text-right text-muted-foreground font-mono text-xs">{row.threshold}</td>
                  <td className="py-3 text-right">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${row.status === 'Compliant' ? 'bg-success/10 text-success' : row.status === 'Warning' ? 'bg-warning/10 text-warning' : 'bg-destructive/10 text-destructive'}`}>{row.status}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Report Approvals */}
      <ReportApprovalPanel metrics={metrics} period={period} dept={dept} candidates={filteredCandidates} alerts={alerts} />

      {/* Trend Line Charts */}
      <div className="bg-card border border-border rounded-xl p-5">
        <h3 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-primary" /> Trend Analysis — Last 6 Months
        </h3>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div>
            <p className="text-xs text-muted-foreground mb-2">Hire Rate & Applicant Volume</p>
            <ResponsiveContainer width="100%" height={160}>
              <LineChart data={trendData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 9, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                <YAxis yAxisId="left" tick={{ fontSize: 9, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} unit="%" />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 9, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 8, fontSize: 11 }} />
                <Legend wrapperStyle={{ fontSize: 11, color: 'hsl(var(--muted-foreground))' }} />
                <Line yAxisId="left" type="monotone" dataKey="Hire Rate" stroke="hsl(var(--chart-1))" strokeWidth={2} dot={{ r: 3 }} unit="%" />
                <Line yAxisId="right" type="monotone" dataKey="Applicants" stroke="hsl(var(--chart-2))" strokeWidth={2} dot={{ r: 3 }} strokeDasharray="4 2" />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div>
            <p className="text-xs text-muted-foreground mb-2">Disparate Impact Ratio & Flagged Count</p>
            <ResponsiveContainer width="100%" height={160}>
              <LineChart data={trendData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 9, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                <YAxis yAxisId="left" tick={{ fontSize: 9, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} unit="%" domain={[0, 120]} />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 9, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 8, fontSize: 11 }} />
                <Legend wrapperStyle={{ fontSize: 11, color: 'hsl(var(--muted-foreground))' }} />
                <ReferenceLine yAxisId="left" y={80} stroke="hsl(var(--destructive))" strokeDasharray="4 2" label={{ value: '80% threshold', fontSize: 8, fill: 'hsl(var(--destructive))' }} />
                <Line yAxisId="left" type="monotone" dataKey="Disparate Impact" stroke="hsl(var(--chart-3))" strokeWidth={2} dot={{ r: 3 }} unit="%" connectNulls />
                <Line yAxisId="right" type="monotone" dataKey="Flagged" stroke="hsl(var(--destructive))" strokeWidth={2} dot={{ r: 3 }} strokeDasharray="4 2" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
        <p className="text-xs text-muted-foreground mt-3 text-center">Based on candidates' applied_date field. Months with no applications show 0.</p>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-card border border-border rounded-xl p-5">
          <h3 className="text-sm font-medium text-foreground mb-4">Gender Distribution by Department (%)</h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={genderChartData} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
              <XAxis dataKey="dept" tick={{ fontSize: 9, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 9, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} unit="%" />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="male" name="Male" fill="hsl(var(--chart-1))" radius={[2,2,0,0]} />
              <Bar dataKey="female" name="Female" fill="hsl(var(--chart-2))" radius={[2,2,0,0]} />
              <Bar dataKey="other" name="Non-binary" fill="hsl(var(--chart-3))" radius={[2,2,0,0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="bg-card border border-border rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-medium text-foreground">Applicant Pool by Ethnicity</h3>
            {!isLivePieData && <span className="text-xs text-muted-foreground bg-secondary px-2 py-0.5 rounded-full">Sample data</span>}
          </div>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={ethnicityPieData} cx="50%" cy="50%" innerRadius={55} outerRadius={85} dataKey="value" paddingAngle={3}
                label={({ name, percent }) => `${(percent * 100).toFixed(0)}%`} labelLine={false}>
                {ethnicityPieData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
              </Pie>
              <Tooltip content={<PieTooltip />} />
              <Legend wrapperStyle={{ fontSize: 11, color: 'hsl(var(--muted-foreground))' }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>

    {exportTemplateOpen && (
      <Dialog open={exportTemplateOpen} onOpenChange={setExportTemplateOpen}>
        <DialogContent className="bg-card border-border max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><ClipboardList className="w-4 h-4" /> Export Template</DialogTitle>
          </DialogHeader>
          <div className="py-2 space-y-2">
            <p className="text-xs text-muted-foreground mb-3">Select what data to include in the CSV export.</p>
            {Object.entries(exportTemplates).map(([key, tmpl]) => (
              <button key={key} onClick={() => setSelectedTemplate(key)}
                className={`w-full text-left p-3 rounded-lg border transition-colors ${selectedTemplate === key ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-secondary hover:border-primary/40'}`}>
                <p className="text-sm font-medium">{tmpl.label}</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {key === 'full' && 'All metrics with values, thresholds & status'}
                  {key === 'summary' && 'High-level overview for executives'}
                  {key === 'violations' && 'Only non-compliant & warning metrics'}
                  {key === 'demographics' && 'Disparate impact metrics by group'}
                </p>
              </button>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setExportTemplateOpen(false)}>Cancel</Button>
            <Button onClick={handleExportCSV}><Download className="w-4 h-4 mr-1" /> Export</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    )}

    {snapshotOpen && (
      <DashboardSnapshotPDF
        open={snapshotOpen}
        onClose={() => setSnapshotOpen(false)}
        candidates={candidates}
        alerts={alerts}
      />
    )}

    {reportOpen && (
      <BiasReportDocument
        candidates={candidates}
        metrics={metrics}
        alerts={alerts}
        period={period}
        dept={dept}
        onClose={() => setReportOpen(false)}
      />
    )}
    </>
  );
}