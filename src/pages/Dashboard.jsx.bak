import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { db } from '@/api/supabaseData';
import MetricCard from '@/components/dashboard/MetricCard';
import BiasGauge from '@/components/dashboard/BiasGauge';
import BiasIndicator from '@/components/dashboard/BiasIndicator';
import DemographicChart from '@/components/dashboard/DemographicChart';
import RecentAlertsList from '@/components/dashboard/RecentAlertsList';
import { Users, ShieldAlert, CheckCircle, BarChart2, Activity, X, Lightbulb, Plus } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, BarChart, Bar, Legend } from 'recharts';
import { Link, useNavigate } from 'react-router-dom';



const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-card border border-border rounded-lg p-3 shadow-xl">
      <p className="text-xs font-medium text-foreground mb-1">{label}</p>
      {payload.map((entry, i) => (
        <p key={i} className="text-xs" style={{ color: entry.color }}>
          {entry.name}: {entry.value}{entry.name.includes('Impact') ? '%' : '%pts'}
        </p>
      ))}
    </div>
  );
};

const MIN_GROUP_SIZE = 10;

const SUGGESTIONS = [
  { label: 'Add trend analysis chart', path: '/reports' },
  { label: 'Create automated email alerts', path: '/reports' },
  { label: 'Add candidate comparison view', path: '/candidates' },
];

export default function Dashboard() {
  const navigate = useNavigate();
  const [comparisonChart, setComparisonChart] = useState(null); // 'gender' | 'ethnicity' | 'scores'
  const [dismissedSuggestions, setDismissedSuggestions] = useState([]);

  const {
    data: candidates = [],
    isLoading: candidatesLoading,
    error: candidatesError,
  } = useQuery({
    queryKey: ['candidates'],
    queryFn: () => db.entities.Candidate.list(),
    refetchInterval: 30000,
  });
  const {
    data: alerts = [],
    isLoading: alertsLoading,
    error: alertsError,
  } = useQuery({
    queryKey: ['alerts'],
    queryFn: () => db.entities.BiasAlert.list(),
    refetchInterval: 30000,
  });

  const dashboardLoading = candidatesLoading || alertsLoading;
  const dashboardError = candidatesError || alertsError;

  const activeAlerts = alerts.filter(a => a.status === 'Active').length;
  const criticalAlerts = alerts.filter(a => a.status === 'Active' && a.severity === 'Critical').length;
  const hired = candidates.filter(c => c.status === 'Hired').length;
  const totalApplicants = candidates.length;
  const hireRate = totalApplicants > 0 ? Math.round((hired / totalApplicants) * 100) : 0;

  // Live demographic chart data
  const genderData = ['Male', 'Female', 'Non-binary'].map(g => {
    const group = candidates.filter(c => c.gender === g);
    const total = group.length;
    const sel = group.filter(c => c.status === 'Hired').length;
    return { group: g, applicants: total, selected: sel };
  }).filter(d => d.applicants >= MIN_GROUP_SIZE);

  const ethnicityData = ['White', 'Black/African American', 'Hispanic/Latino', 'Asian', 'Native American', 'Pacific Islander'].map(e => {
    const group = candidates.filter(c => c.ethnicity === e);
    const total = group.length;
    const sel = group.filter(c => c.status === 'Hired').length;
    return { group: e.split('/')[0], applicants: total, selected: sel };
  }).filter(d => d.applicants >= MIN_GROUP_SIZE);

  // Screening ratios compare the lowest observed group selection rate with
  // the highest observed group selection rate. Missing comparisons stay null.
  const selectionRatio = (groups) => {
    const rates = groups
      .filter(group => group.length >= MIN_GROUP_SIZE)
      .map(group => group.filter(c => c.status === 'Hired').length / group.length);
    if (rates.length < 2) return null;
    const highest = Math.max(...rates);
    const lowest = Math.min(...rates);
    if (highest <= 0) return null;
    return Math.round((lowest / highest) * 100);
  };

  const genderGroups = ['Male', 'Female', 'Non-binary']
    .map(g => candidates.filter(c => c.gender === g));
  const ethnicityGroups = ['White', 'Black/African American', 'Hispanic/Latino', 'Asian', 'Native American', 'Pacific Islander', 'Two or more races']
    .map(e => candidates.filter(c => c.ethnicity === e));
  const ageGroups = ['18-25', '26-35', '36-45', '46-55', '55+']
    .map(age => candidates.filter(c => c.age_group === age));

  const genderDI = selectionRatio(genderGroups);
  const ethDI = selectionRatio(ethnicityGroups);
  const ageDI = selectionRatio(ageGroups);
  const availableRatios = [genderDI, ethDI, ageDI].filter(value => value !== null);
  const overallFairness = availableRatios.length === 3
    ? Math.round(availableRatios.reduce((sum, value) => sum + value, 0) / availableRatios.length)
    : null;

  // Live trend data (last 6 months)
  const trendData = (() => {
    const now = new Date();
    return Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
      const label = d.toLocaleDateString('en-US', { month: 'short' });
      const mc = candidates.filter(c => {
        if (!c.applied_date) return false;
        const cd = new Date(c.applied_date);
        return cd.getFullYear() === d.getFullYear() && cd.getMonth() === d.getMonth();
      });
      const mGroup = mc.filter(c => c.gender === 'Male');
      const fGroup = mc.filter(c => c.gender === 'Female');
      const mRate = mGroup.length ? mGroup.filter(c => c.status === 'Hired').length / mGroup.length : null;
      const fRate = fGroup.length ? fGroup.filter(c => c.status === 'Hired').length / fGroup.length : null;
      const di = mGroup.length >= MIN_GROUP_SIZE && fGroup.length >= MIN_GROUP_SIZE && mRate !== null && fRate !== null && Math.max(mRate, fRate) > 0
        ? Math.round((Math.min(mRate, fRate) / Math.max(mRate, fRate)) * 100)
        : null;
      const gap = mGroup.length >= MIN_GROUP_SIZE && fGroup.length >= MIN_GROUP_SIZE && mRate !== null && fRate !== null ? Math.round(Math.abs(mRate - fRate) * 100) : null;
      return { month: label, disparateImpact: di, selectionGap: gap };
    });
  })();

  // Comparison chart data
  const genderComparisonData = ['Male','Female','Non-binary'].map(g => {
    const group = candidates.filter(c => c.gender === g);
    return {
      group: g,
      Applied: group.length,
      Hired: group.filter(c => c.status === 'Hired').length,
      Rejected: group.filter(c => c.status === 'Rejected').length,
    };
  }).filter(d => d.Applied >= MIN_GROUP_SIZE);

  const ethnicityComparisonData = ['White','Black/African American','Hispanic/Latino','Asian'].map(e => {
    const group = candidates.filter(c => c.ethnicity === e);
    const shortName = e.split('/')[0];
    return {
      group: shortName,
      Applied: group.length,
      Hired: group.filter(c => c.status === 'Hired').length,
      Rejected: group.filter(c => c.status === 'Rejected').length,
    };
  }).filter(d => d.Applied >= MIN_GROUP_SIZE);

  const scoreComparisonData = ['Male','Female','Non-binary'].map(g => {
    const group = candidates.filter(c => c.gender === g && c.assessment_score);
    const avg = group.length ? Math.round(group.reduce((s, c) => s + c.assessment_score, 0) / group.length) : 0;
    const intGroup = candidates.filter(c => c.gender === g && c.interview_score);
    const avgInt = intGroup.length ? Math.round(intGroup.reduce((s, c) => s + c.interview_score, 0) / intGroup.length) : 0;
    return { group: g, 'Assess. Score': avg, 'Interview Score': avgInt };
  }).filter(d => candidates.filter(c => c.gender === d.group).length >= MIN_GROUP_SIZE && (d['Assess. Score'] > 0 || d['Interview Score'] > 0));

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold font-dm text-foreground">Bias Detection Dashboard</h1>
        <p className="text-muted-foreground text-sm mt-1">Monitoring of hiring outcomes and selection-rate indicators</p>
      </div>

      {dashboardError && (
        <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          Could not load dashboard data: {dashboardError.message}
        </div>
      )}
      {dashboardLoading && (
        <div className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
          Loading your organization's dashboard data…
        </div>
      )}

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Link to="/candidates">
          <MetricCard title="Total Applicants" value={totalApplicants} subtitle="Click to view candidates" icon={Users} color="blue" />
        </Link>
        <Link to="/alerts">
          <MetricCard title="Active Alerts" value={activeAlerts} subtitle={`${criticalAlerts} critical`} icon={ShieldAlert} color="red" alert={criticalAlerts > 0 ? `${criticalAlerts} critical bias detected` : null} />
        </Link>
        <button className="text-left" onClick={() => setComparisonChart('gender')}>
          <MetricCard title="Hired Candidates" value={hired} subtitle={`${candidates.filter(c => c.status === 'Rejected').length} rejected · click to compare`} icon={BarChart2} color="yellow" />
        </button>
        <button className="text-left" onClick={() => setComparisonChart('scores')}>
          <MetricCard title="Hire Rate" value={totalApplicants ? `${hireRate}%` : "—"} subtitle="Click to compare by group" icon={CheckCircle} color="green" />
        </button>
      </div>

      {/* Suggestions */}
      {dismissedSuggestions.length < SUGGESTIONS.length && (
        <div className="bg-card border border-border rounded-xl px-4 py-3">
          <div className="flex items-center gap-2 mb-2">
            <Lightbulb className="w-3.5 h-3.5 text-warning" />
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Suggestions</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {SUGGESTIONS.filter((_, i) => !dismissedSuggestions.includes(i)).map((s, idx) => {
              const realIdx = SUGGESTIONS.indexOf(s);
              return (
                <div key={realIdx} className="flex items-center gap-1">
                  <button
                    onClick={() => navigate(s.path)}
                    className="text-sm text-foreground bg-secondary hover:bg-secondary/80 border border-border rounded-xl px-4 py-1.5 transition-colors"
                  >
                    {s.label}
                  </button>
                  <button
                    onClick={() => setDismissedSuggestions(prev => [...prev, realIdx])}
                    className="text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5 rotate-45" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Bias Gauges + Indicator Row */}
      <div>
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">Selection-Rate Screening Ratios</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <BiasGauge value={overallFairness} label="Overall Screening Ratio" description="Average of available category ratios; shown only when all three are available" />
          <BiasGauge value={genderDI} label="Gender Selection Ratio" description="Lowest-to-highest observed group selection rate" />
          <BiasGauge value={ethDI} label="Ethnicity Selection Ratio" description="Lowest-to-highest observed group selection rate" />
          <BiasGauge value={ageDI} label="Age Selection Ratio" description="Lowest-to-highest observed group selection rate" />
        </div>
        {/* Bias Alert Indicators Strip */}
        <div className="mt-3 bg-card border border-border rounded-xl p-4 flex flex-wrap items-center gap-4">
          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Live Indicators:</span>
          <BiasIndicator value={overallFairness} threshold={80} label="Overall" variant="badge" />
          <BiasIndicator value={genderDI} threshold={80} label="Gender" variant="badge" />
          <BiasIndicator value={ethDI} threshold={80} label="Ethnicity" variant="badge" />
          <BiasIndicator value={ageDI} threshold={80} label="Age" variant="badge" />
          <span className="text-xs text-muted-foreground basis-full">
            Groups with fewer than 10 records are excluded from aggregate ratios. These are screening indicators—not proof of discrimination or legal compliance.
          </span>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <button className="text-left" onClick={() => setComparisonChart('gender')}>
          <DemographicChart data={genderData} title="Gender: Applicants vs. Hired (count) — click to drill down" />
        </button>
        <button className="text-left w-full" onClick={() => setComparisonChart('ethnicity')}>
          <DemographicChart data={ethnicityData} title="Ethnicity: Applicants vs. Hired (count) — click to drill down" />
        </button>
      </div>

      {/* Comparison Chart Panel */}
      {comparisonChart && (
        <div className="bg-card border border-primary/30 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="flex gap-2">
                {[['gender','By Gender'],['ethnicity','By Ethnicity'],['scores','Score Comparison']].map(([key, label]) => (
                  <button key={key} onClick={() => setComparisonChart(key)}
                    className={`text-xs px-3 py-1.5 rounded-lg font-medium transition-colors ${comparisonChart === key ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground hover:text-foreground'}`}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <button onClick={() => setComparisonChart(null)} className="text-muted-foreground hover:text-foreground"><X className="w-4 h-4" /></button>
          </div>
          <h3 className="text-sm font-medium text-foreground mb-4">
            {comparisonChart === 'gender' && 'Hiring Outcomes by Gender'}
            {comparisonChart === 'ethnicity' && 'Hiring Outcomes by Ethnicity'}
            {comparisonChart === 'scores' && 'Average Scores by Gender'}
          </h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart
              data={comparisonChart === 'gender' ? genderComparisonData : comparisonChart === 'ethnicity' ? ethnicityComparisonData : scoreComparisonData}
              margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
              <XAxis dataKey="group" tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 8, fontSize: 11 }} />
              <Legend wrapperStyle={{ fontSize: 11, color: 'hsl(var(--muted-foreground))' }} />
              {comparisonChart === 'scores' ? (
                <>
                  <Bar dataKey="Assess. Score" fill="hsl(var(--chart-1))" radius={[3,3,0,0]} />
                  <Bar dataKey="Interview Score" fill="hsl(var(--chart-2))" radius={[3,3,0,0]} />
                </>
              ) : (
                <>
                  <Bar dataKey="Applied" fill="hsl(var(--chart-1))" radius={[3,3,0,0]} />
                  <Bar dataKey="Hired" fill="hsl(var(--chart-3))" radius={[3,3,0,0]} />
                  <Bar dataKey="Rejected" fill="hsl(var(--chart-5))" radius={[3,3,0,0]} />
                </>
              )}
            </BarChart>
          </ResponsiveContainer>
          <p className="text-xs text-muted-foreground mt-2 text-center">Based on {candidates.length} candidates in your pipeline</p>
        </div>
      )}

      {/* Trend Chart + Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-card border border-border rounded-xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <Activity className="w-4 h-4 text-primary" />
            <h3 className="text-sm font-medium text-foreground">Selection-Rate Screening Trend (6 Months)</h3>
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={trendData} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
              <Tooltip content={<CustomTooltip />} />
              <Line type="monotone" dataKey="disparateImpact" name="Disparate Impact" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="selectionGap" name="Selection Gap" stroke="hsl(var(--accent))" strokeWidth={2} dot={false} strokeDasharray="4 2" />
            </LineChart>
          </ResponsiveContainer>
          <div className="flex items-center gap-6 mt-2">
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-0.5 bg-primary rounded" />
              <span className="text-xs text-muted-foreground">Disparate Impact %</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-0.5 bg-accent rounded" style={{backgroundImage: 'repeating-linear-gradient(to right, hsl(var(--accent)) 0, hsl(var(--accent)) 4px, transparent 4px, transparent 6px)'}} />
              <span className="text-xs text-muted-foreground">Selection Gap %pts</span>
            </div>
          </div>
        </div>

        <RecentAlertsList />
      </div>
    </div>
  );
}