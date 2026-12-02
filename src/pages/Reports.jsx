import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { db } from '@/api/supabaseData';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import {
  FileText,
  Download,
  BarChart2,
  Users,
  Shield,
  TrendingUp,
  Zap,
  Loader2,
  CheckCircle,
  MessageSquare,
  LayoutDashboard,
  Mail,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Send,
  Camera
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter
} from '@/components/ui/dialog';
import BiasReportDocument from '@/components/reports/BiasReportDocument';
import DashboardSnapshotPDF from '@/components/reports/DashboardSnapshotPDF';
import ReportApprovalPanel from '@/components/reports/ReportApprovalPanel';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
  LineChart,
  Line,
  ReferenceLine
} from 'recharts';
import { toast } from 'sonner';

const PIE_COLORS = [
  'hsl(var(--chart-1))',
  'hsl(var(--chart-2))',
  'hsl(var(--chart-3))',
  'hsl(var(--chart-4))',
  'hsl(var(--chart-5))'
];

const MIN_GROUP_SIZE = 10;

const DEPARTMENTS = [
  'All',
  'Cybersecurity',
  'Marketing',
  'Finance',
  'Data Analytics',
  'Customer Success',
  'Operations',
  'Biomedical Research',
  'Product Management',
  'Human Resources',
  'Software Engineering'
];

const GENDER_GROUPS = ['Male', 'Female', 'Non-binary'];

const ETHNICITY_GROUPS = [
  'White',
  'Black/African American',
  'Hispanic/Latino',
  'Asian',
  'Native American',
  'Pacific Islander',
  'Two or more races'
];

function normalizeGender(value) {
  if (value === null || value === undefined) return '';

  const normalized = String(value)
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');

  if (
    normalized === 'male' ||
    normalized === 'm' ||
    normalized === 'man'
  ) {
    return 'Male';
  }

  if (
    normalized === 'female' ||
    normalized === 'f' ||
    normalized === 'woman'
  ) {
    return 'Female';
  }

  if (
    normalized === 'non-binary' ||
    normalized === 'nonbinary' ||
    normalized === 'non binary'
  ) {
    return 'Non-binary';
  }

  return String(value).trim();
}

function normalizeEthnicity(value) {
  if (value === null || value === undefined) return '';

  const normalized = String(value)
    .trim()
    .replace(/\s+/g, ' ');

  const lower = normalized.toLowerCase();

  if (
    lower === 'black' ||
    lower === 'african american' ||
    lower === 'black/african american'
  ) {
    return 'Black/African American';
  }

  if (
    lower === 'hispanic' ||
    lower === 'latino' ||
    lower === 'hispanic/latino'
  ) {
    return 'Hispanic/Latino';
  }

  if (lower === 'two or more races' || lower === 'multiracial') {
    return 'Two or more races';
  }

  return normalized;
}

function normalizeBoolean(value) {
  if (typeof value === 'boolean') return value;

  if (value === null || value === undefined) return false;

  const normalized = String(value).trim().toLowerCase();

  return (
    normalized === 'true' ||
    normalized === '1' ||
    normalized === 'yes' ||
    normalized === 'y' ||
    normalized === 'flagged'
  );
}

function parseNumber(value) {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  const parsed = Number(String(value).replace(/[%,$\s]/g, ''));

  return Number.isFinite(parsed) ? parsed : null;
}

function getApplicationDate(candidate) {
  return candidate?.application_date || candidate?.applied_date || null;
}

function parseApplicationDate(candidate) {
  const rawDate = getApplicationDate(candidate);

  if (!rawDate) return null;

  const date = new Date(rawDate);

  return Number.isNaN(date.getTime()) ? null : date;
}

function isHired(candidate) {
  return String(candidate?.status || '').trim().toLowerCase() === 'hired';
}

function isFlagged(candidate) {
  return (
    normalizeBoolean(candidate?.bias_flagged) ||
    normalizeBoolean(candidate?.bias_flag)
  );
}

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;

  return (
    <div className="bg-card border border-border rounded-lg p-3 shadow-xl">
      <p className="text-xs font-medium text-foreground mb-1">
        {label}
      </p>

      {payload.map((entry, index) => (
        <p
          key={index}
          className="text-xs"
          style={{ color: entry.color }}
        >
          {entry.name}: {entry.value}%
        </p>
      ))}
    </div>
  );
};

const PieTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;

  const { name, value, payload: entry } = payload[0];

  return (
    <div className="bg-card border border-border rounded-lg px-3 py-2 shadow-xl">
      <p className="text-xs font-semibold text-foreground">
        {name}
      </p>

      <p className="text-xs text-muted-foreground mt-0.5">
        Count:{' '}
        <span className="text-foreground font-medium">
          {value}
        </span>
      </p>

      <p className="text-xs text-muted-foreground">
        Share:{' '}
        <span className="text-foreground font-medium">
          {entry.percent
            ? `${(entry.percent * 100).toFixed(1)}%`
            : ''}
        </span>
      </p>
    </div>
  );
};

function computeSelectionRatio(groups) {
  const rates = groups
    .filter(group => group.length >= MIN_GROUP_SIZE)
    .map(group => {
      const hired = group.filter(isHired).length;
      return group.length > 0 ? hired / group.length : 0;
    });

  if (rates.length < 2) return null;

  const highest = Math.max(...rates);

  if (highest <= 0) return null;

  return Math.round(
    (Math.min(...rates) / highest) * 100
  );
}

function computeBiasMetrics(candidates) {
  if (!candidates.length) return [];

  const results = [];

  // Gender selection-rate ratio
  const genderGroups = GENDER_GROUPS.map(gender =>
    candidates.filter(
      candidate =>
        normalizeGender(candidate.gender) === gender
    )
  );

  const genderDI = computeSelectionRatio(genderGroups);

  if (genderDI !== null) {
    results.push({
      metric: 'Selection Rate Ratio',
      group: 'Gender',
      value: `${genderDI}%`,
      threshold: '≥80% screening reference',
      raw: genderDI,
      thresholdNum: 80,
      status:
        genderDI >= 80
          ? 'Compliant'
          : genderDI >= 72
            ? 'Warning'
            : 'Non-Compliant'
    });
  }

  // Ethnicity selection-rate ratio
  const ethnicityGroups = ETHNICITY_GROUPS.map(
    ethnicity =>
      candidates.filter(
        candidate =>
          normalizeEthnicity(candidate.ethnicity) === ethnicity
      )
  );

  const ethnicityDI = computeSelectionRatio(
    ethnicityGroups
  );

  if (ethnicityDI !== null) {
    results.push({
      metric: 'Selection Rate Ratio',
      group: 'Ethnicity',
      value: `${ethnicityDI}%`,
      threshold: '≥80% screening reference',
      raw: ethnicityDI,
      thresholdNum: 80,
      status:
        ethnicityDI >= 80
          ? 'Compliant'
          : ethnicityDI >= 72
            ? 'Warning'
            : 'Non-Compliant'
    });
  }

  // Gender assessment score gap
  const males = candidates.filter(
    candidate =>
      normalizeGender(candidate.gender) === 'Male'
  );

  const females = candidates.filter(
    candidate =>
      normalizeGender(candidate.gender) === 'Female'
  );

  const maleScores = males
    .map(candidate =>
      parseNumber(candidate.assessment_score)
    )
    .filter(score => score !== null);

  const femaleScores = females
    .map(candidate =>
      parseNumber(candidate.assessment_score)
    )
    .filter(score => score !== null);

  if (
    maleScores.length >= MIN_GROUP_SIZE &&
    femaleScores.length >= MIN_GROUP_SIZE
  ) {
    const maleAverage =
      maleScores.reduce((sum, score) => sum + score, 0) /
      maleScores.length;

    const femaleAverage =
      femaleScores.reduce(
        (sum, score) => sum + score,
        0
      ) / femaleScores.length;

    const gap = Math.abs(
      maleAverage - femaleAverage
    );

    const gapRounded = Number(gap.toFixed(1));

    results.push({
      metric: 'Score Gap',
      group: 'Gender (Assess.)',
      value: `${gapRounded} pts`,
      threshold: '≤5 pts',
      raw: gapRounded,
      thresholdNum: 5,
      status:
        gapRounded <= 5
          ? 'Compliant'
          : gapRounded <= 10
            ? 'Warning'
            : 'Non-Compliant',
      lowerIsBetter: true
    });
  }

  // Flagged candidate share
  if (candidates.length >= MIN_GROUP_SIZE) {
    const flaggedCount =
      candidates.filter(isFlagged).length;

    const flagRate = Math.round(
      (flaggedCount / candidates.length) * 100
    );

    results.push({
      metric: 'Flagged Record Share',
      group: 'All Candidates',
      value: `${flagRate}%`,
      threshold: '≤5% review reference',
      raw: flagRate,
      thresholdNum: 5,
      status:
        flagRate <= 5
          ? 'Compliant'
          : flagRate <= 10
            ? 'Warning'
            : 'Non-Compliant',
      lowerIsBetter: true
    });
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
  const [exportTemplateOpen, setExportTemplateOpen] =
    useState(false);
  const [selectedTemplate, setSelectedTemplate] =
    useState('full');

  // Quick Actions
  const [slackEnabled, setSlackEnabled] = useState(false);
  const [slackWebhook, setSlackWebhook] = useState('');
  const [slackExpanded, setSlackExpanded] =
    useState(false);

  const [emailEnabled, setEmailEnabled] =
    useState(false);
  const [emailAddress, setEmailAddress] =
    useState('');
  const [emailFrequency, setEmailFrequency] =
    useState('weekly');
  const [emailExpanded, setEmailExpanded] =
    useState(false);

  const [widgetsAdded, setWidgetsAdded] =
    useState(false);

  const [sendingDigest, setSendingDigest] =
    useState(false);

  const { data: candidates = [] } = useQuery({
    queryKey: ['candidates'],
    queryFn: () => db.entities.Candidate.list(),
    refetchInterval: 30000
  });

  const { data: alerts = [] } = useQuery({
    queryKey: ['alerts'],
    queryFn: () => db.entities.BiasAlert.list(),
    refetchInterval: 30000
  });

  const filteredCandidates =
    dept === 'All'
      ? candidates
      : candidates.filter(
          candidate =>
            String(candidate.department || '')
              .trim()
              .toLowerCase() ===
            dept.trim().toLowerCase()
        );

  const metrics =
    computeBiasMetrics(filteredCandidates);

  const createAlertMutation = useMutation({
    mutationFn: alertData =>
      db.entities.BiasAlert.create(alertData),

    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: ['alerts']
      })
  });

  const updateAlertMutation = useMutation({
    mutationFn: ({ id, data }) =>
      db.entities.BiasAlert.update(id, data),

    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: ['alerts']
      })
  });

  const handleDetectAndAlert = async () => {
    setDetecting(true);

    try {
      const issues = metrics.filter(
        metric => metric.status !== 'Compliant'
      );

      let created = 0;
      let updated = 0;

      for (const issue of issues) {
        const alertType =
          issue.metric === 'Selection Rate Ratio'
            ? 'Disparate Impact'
            : issue.metric === 'Score Gap'
              ? 'Score Gap'
              : 'Demographic Imbalance';

        const severity =
          issue.status === 'Non-Compliant'
            ? 'High'
            : 'Medium';

        const description =
          `${issue.metric} for ${issue.group}: ` +
          `${issue.value} (threshold: ${issue.threshold}) ` +
          `— detected from ${filteredCandidates.length} candidates`;

        const existing = alerts.find(
          alert =>
            alert.type === alertType &&
            alert.demographic_group === issue.group &&
            alert.status === 'Active'
        );

        if (existing) {
          if (
            Number(existing.metric_value) !==
            Number(issue.raw)
          ) {
            await updateAlertMutation.mutateAsync({
              id: existing.id,
              data: {
                metric_value: issue.raw,
                severity,
                description
              }
            });

            updated++;
          }
        } else {
          await createAlertMutation.mutateAsync({
            type: alertType,
            severity,
            demographic_group: issue.group,
            metric_name: issue.metric,
            metric_value: issue.raw,
            threshold: issue.thresholdNum,
            description,
            status: 'Active',
            department:
              dept !== 'All' ? dept : undefined
          });

          created++;
        }
      }

      setDetected(created + updated);

      if (created > 0 || updated > 0) {
        toast.success(
          `${created > 0 ? `${created} new alert(s) created` : ''}` +
            `${
              created > 0 && updated > 0
                ? ', '
                : ''
            }` +
            `${
              updated > 0
                ? `${updated} updated with new values`
                : ''
            }`
        );
      } else {
        toast.success(
          issues.length > 0
            ? 'All violations already up to date'
            : 'All metrics compliant — no alerts needed'
        );
      }
    } catch (error) {
      console.error(
        'Failed to detect and send alerts:',
        error
      );

      toast.error(
        error?.message ||
          'Could not create or update bias alerts.'
      );
    } finally {
      setDetecting(false);
    }
  };

  const exportTemplates = {
    full: {
      label: 'Full Compliance Report',
      headers: [
        'Metric',
        'Group',
        'Value',
        'Threshold',
        'Status'
      ],
      rows: metric => [
        metric.metric,
        metric.group,
        metric.value,
        metric.threshold,
        metric.status
      ]
    },

    summary: {
      label: 'Executive Summary',
      headers: [
        'Metric',
        'Status',
        'Risk'
      ],
      rows: metric => [
        metric.metric,
        metric.status,
        metric.status === 'Non-Compliant'
          ? 'High'
          : metric.status === 'Warning'
            ? 'Medium'
            : 'Low'
      ]
    },

    violations: {
      label: 'Violations Only',
      headers: [
        'Metric',
        'Group',
        'Value',
        'Threshold'
      ],
      rows: null,
      filter: metric =>
        metric.status !== 'Compliant'
    },

    demographics: {
      label: 'Demographics Breakdown',
      headers: [
        'Metric',
        'Group',
        'Value',
        'Threshold',
        'Status'
      ],
      rows: metric => [
        metric.metric,
        metric.group,
        metric.value,
        metric.threshold,
        metric.status
      ],
      filter: metric =>
        metric.metric === 'Selection Rate Ratio'
    }
  };

  const escapeCsvValue = value => {
    const text = String(
      value ?? ''
    ).replace(/"/g, '""');

    return `"${text}"`;
  };

  const handleExportCSV = () => {
    const template =
      exportTemplates[selectedTemplate];

    setGenerating(true);
    setExportTemplateOpen(false);

    setTimeout(() => {
      let data = metrics;

      if (template.filter) {
        data = data.filter(template.filter);
      }

      const rowFn =
        template.rows ||
        exportTemplates.full.rows;

      const headers = template.headers;

      const rows = data.map(rowFn);

      const csv = [
        headers.map(escapeCsvValue).join(','),
        ...rows.map(row =>
          row.map(escapeCsvValue).join(',')
        )
      ].join('\n');

      const blob = new Blob([csv], {
        type: 'text/csv;charset=utf-8;'
      });

      const url =
        URL.createObjectURL(blob);

      const anchor =
        document.createElement('a');

      anchor.href = url;

      anchor.download =
        `BiasGuard_${template.label.replace(
          / /g,
          '_'
        )}_${period.replace(/\s+/g, '_')}.csv`;

      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();

      URL.revokeObjectURL(url);

      setGenerating(false);

      toast.success(
        `"${template.label}" exported`
      );
    }, 400);
  };

  /*
   * Trend data is based on the dates that actually exist
   * in the imported candidate dataset.
   *
   * The final CSV uses application_date.
   * applied_date remains as a backwards-compatible fallback.
   */
  const trendData = (() => {
    const validCandidates =
      candidates
        .map(candidate => ({
          candidate,
          date: parseApplicationDate(
            candidate
          )
        }))
        .filter(item => item.date);

    if (!validCandidates.length) {
      return [];
    }

    const latestDate =
      validCandidates.reduce(
        (latest, item) =>
          item.date > latest
            ? item.date
            : latest,
        validCandidates[0].date
      );

    const months = Array.from(
      { length: 6 },
      (_, index) => {
        const date = new Date(
          latestDate.getFullYear(),
          latestDate.getMonth() -
            (5 - index),
          1
        );

        return {
          label: date.toLocaleDateString(
            'en-US',
            {
              month: 'short',
              year: '2-digit'
            }
          ),
          year:
            date.getFullYear(),
          month:
            date.getMonth()
        };
      }
    );

    return months.map(
      ({ label, year, month }) => {
        const monthCandidates =
          validCandidates
            .filter(({ date }) =>
              date.getFullYear() ===
                year &&
              date.getMonth() ===
                month
            )
            .map(item =>
              item.candidate
            );

        const hired =
          monthCandidates.filter(
            isHired
          ).length;

        const applicants =
          monthCandidates.length;

        const females =
          monthCandidates.filter(
            candidate =>
              normalizeGender(
                candidate.gender
              ) === 'Female'
          );

        const males =
          monthCandidates.filter(
            candidate =>
              normalizeGender(
                candidate.gender
              ) === 'Male'
          );

        const femaleHireRate =
          females.length > 0
            ? females.filter(
                isHired
              ).length /
              females.length
            : null;

        const maleHireRate =
          males.length > 0
            ? males.filter(
                isHired
              ).length /
              males.length
            : null;

        let disparateImpact =
          null;

        if (
          femaleHireRate !== null &&
          maleHireRate !== null &&
          maleHireRate > 0
        ) {
          disparateImpact =
            Math.round(
              (femaleHireRate /
                maleHireRate) *
                100
            );
        }

        return {
          month: label,

          'Hire Rate':
            applicants > 0
              ? Math.round(
                  (hired /
                    applicants) *
                    100
                )
              : 0,

          'Disparate Impact':
            disparateImpact,

          Applicants:
            applicants,

          Flagged:
            monthCandidates.filter(
              isFlagged
            ).length
        };
      }
    );
  })();

  const handleSendDigest = async () => {
    if (!emailAddress) {
      toast.error(
        'Enter a recipient email first'
      );
      setEmailExpanded(true);
      return;
    }

    setSendingDigest(true);

    const violations =
      metrics.filter(
        metric =>
          metric.status !==
          'Compliant'
      );

    const complianceRate =
      metrics.length > 0
        ? Math.round(
            (metrics.filter(
              metric =>
                metric.status ===
                'Compliant'
            ).length /
              metrics.length) *
              100
          )
        : null;

    const body = `
BiasGuard Alert Digest — ${period}
Generated: ${new Date().toLocaleDateString()}

SUMMARY
• Candidates analyzed: ${filteredCandidates.length}
• Screening summary: ${
      complianceRate !== null
        ? `${complianceRate}% of calculated indicators are above the configured threshold`
        : 'Insufficient data to calculate indicators'
    }
• Active alerts: ${
      alerts.filter(
        alert =>
          String(
            alert.status
          ).toLowerCase() ===
          'active'
      ).length
    }
• Violations: ${violations.length}

${
  violations.length > 0
    ? `VIOLATIONS
${violations
  .map(
    violation =>
      `• ${violation.metric} (${violation.group}): ${violation.value} — threshold ${violation.threshold}`
  )
  .join('\n')}`
    : 'No calculated indicators are currently available; no compliance conclusion can be drawn.'
}

This digest was sent automatically by BiasGuard.
    `.trim();

    try {
      await db.integrations.Core.SendEmail({
        to: emailAddress,
        subject:
          `BiasGuard Compliance Digest — ${period}`,
        body
      });

      toast.success(
        `Digest sent to ${emailAddress}`
      );
    } catch (error) {
      toast.error(
        error?.message ||
          'Could not send the digest. Configure the Supabase send-email Edge Function first.'
      );
    } finally {
      setSendingDigest(false);
    }
  };

  /*
   * Live gender distribution by the actual departments
   * in the final CSV.
   */
  const genderChartData =
    DEPARTMENTS.filter(
      department =>
        department !== 'All'
    ).map(department => {
      const departmentCandidates =
        candidates.filter(
          candidate =>
            String(
              candidate.department ||
                ''
            )
              .trim()
              .toLowerCase() ===
            department
              .trim()
              .toLowerCase()
        );

      const total =
        departmentCandidates.length;

      return {
        dept:
          department.length > 13
            ? `${department.slice(
                0,
                11
              )}…`
            : department,

        male:
          total > 0
            ? Math.round(
                (departmentCandidates.filter(
                  candidate =>
                    normalizeGender(
                      candidate.gender
                    ) === 'Male'
                ).length /
                  total) *
                  100
              )
            : 0,

        female:
          total > 0
            ? Math.round(
                (departmentCandidates.filter(
                  candidate =>
                    normalizeGender(
                      candidate.gender
                    ) === 'Female'
                ).length /
                  total) *
                  100
              )
            : 0,

        other:
          total > 0
            ? Math.round(
                (departmentCandidates.filter(
                  candidate =>
                    normalizeGender(
                      candidate.gender
                    ) ===
                    'Non-binary'
                ).length /
                  total) *
                  100
              )
            : 0
      };
    });

  const ethnicityPieDataLive =
    (() => {
      const groups = {};

      candidates.forEach(
        candidate => {
          const ethnicity =
            normalizeEthnicity(
              candidate.ethnicity
            );

          if (
            ethnicity &&
            ethnicity.toLowerCase() !==
              'prefer not to say'
          ) {
            groups[
              ethnicity
            ] =
              (groups[
                ethnicity
              ] || 0) + 1;
          }
        }
      );

      return Object.entries(
        groups
      )
        .map(
          ([name, value]) => ({
            name,
            value
          })
        )
        .sort(
          (a, b) =>
            b.value -
            a.value
        )
        .slice(0, 5);
    })();

  const FALLBACK_PIE = [
    {
      name: 'White',
      value: 44
    },
    {
      name: 'Asian',
      value: 19
    },
    {
      name: 'Black',
      value: 18
    },
    {
      name: 'Hispanic',
      value: 15
    },
    {
      name: 'Other',
      value: 4
    }
  ];

  const ethnicityPieData =
    ethnicityPieDataLive.length >
    0
      ? ethnicityPieDataLive
      : FALLBACK_PIE;

  const isLivePieData =
    ethnicityPieDataLive.length >
    0;

  const summaryStats = [
    {
      label:
        'Candidates Analyzed',
      value:
        filteredCandidates.length,
      icon: Users,
      color:
        'text-primary'
    },

    {
      label:
        'Alerts Generated',
      value:
        alerts.length,
      icon: Shield,
      color:
        'text-destructive'
    },

    {
      label:
        'Compliant Metrics',
      value:
        metrics.filter(
          metric =>
            metric.status ===
            'Compliant'
        ).length,
      icon: TrendingUp,
      color:
        'text-success'
    },

    {
      label:
        'Violations Found',
      value:
        metrics.filter(
          metric =>
            metric.status ===
            'Non-Compliant'
        ).length,
      icon: BarChart2,
      color:
        'text-warning'
    }
  ];

  return (
    <>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-start justify-between flex-wrap gap-4">
          <div>
            <h1 className="text-2xl font-bold font-dm">
              Bias Reports
            </h1>

            <p className="text-muted-foreground text-sm mt-1">
              Live analysis of candidate data with automated bias detection
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant="outline"
              onClick={() =>
                setSnapshotOpen(true)
              }
              className="flex items-center gap-2 text-sm"
            >
              <Camera className="w-4 h-4" />
              Snapshot PDF
            </Button>

            <Button
              variant="outline"
              onClick={() =>
                setReportOpen(true)
              }
              className="flex items-center gap-2 text-sm"
            >
              <FileText className="w-4 h-4" />
              Generate Report
            </Button>

            <Button
              variant="outline"
              onClick={() =>
                setExportTemplateOpen(
                  true
                )
              }
              disabled={generating}
              className="flex items-center gap-2 text-sm"
            >
              <Download className="w-4 h-4" />
              {generating
                ? 'Exporting...'
                : 'Export CSV'}
            </Button>

            <Button
              onClick={
                handleDetectAndAlert
              }
              disabled={detecting}
              className="flex items-center gap-2 text-sm bg-destructive hover:bg-destructive/90"
            >
              {detecting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : detected !== null ? (
                <CheckCircle className="w-4 h-4" />
              ) : (
                <Zap className="w-4 h-4" />
              )}

              {detecting
                ? 'Detecting...'
                : detected !== null
                  ? `${detected} Alerts Sent`
                  : 'Detect & Send Alerts'}
            </Button>
          </div>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-3 flex-wrap bg-card border border-border rounded-xl p-4">
          <div>
            <Label className="text-xs text-muted-foreground">
              Time Period
            </Label>

            <Select
              value={period}
              onValueChange={
                setPeriod
              }
            >
              <SelectTrigger className="mt-1 w-36 bg-secondary border-border h-8 text-sm">
                <SelectValue />
              </SelectTrigger>

              <SelectContent>
                {[
                  'Q1 2026',
                  'Q2 2026',
                  'Q3 2026',
                  'Q4 2026',
                  'Full Year 2026'
                ].map(
                  periodOption => (
                    <SelectItem
                      key={
                        periodOption
                      }
                      value={
                        periodOption
                      }
                    >
                      {
                        periodOption
                      }
                    </SelectItem>
                  )
                )}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label className="text-xs text-muted-foreground">
              Department
            </Label>

            <Select
              value={dept}
              onValueChange={
                setDept
              }
            >
              <SelectTrigger className="mt-1 w-48 bg-secondary border-border h-8 text-sm">
                <SelectValue />
              </SelectTrigger>

              <SelectContent>
                {DEPARTMENTS.map(
                  department => (
                    <SelectItem
                      key={
                        department
                      }
                      value={
                        department
                      }
                    >
                      {
                        department
                      }
                    </SelectItem>
                  )
                )}
              </SelectContent>
            </Select>
          </div>

          <div className="ml-auto flex items-end pb-0.5">
            <p className="text-xs text-muted-foreground">
              Analyzing{' '}
              <span className="text-foreground font-medium">
                {
                  filteredCandidates.length
                }
              </span>{' '}
              candidates
            </p>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* Slack Notifications */}
          <div className="bg-card border border-border rounded-xl p-4">
            <div
              className="flex items-center justify-between cursor-pointer"
              onClick={() =>
                setSlackExpanded(
                  value =>
                    !value
                )
              }
            >
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-[#4A154B]/20 flex items-center justify-center">
                  <MessageSquare className="w-3.5 h-3.5 text-[#E01E5A]" />
                </div>

                <div>
                  <p className="text-sm font-medium text-foreground">
                    Slack Notifications
                  </p>

                  <p className="text-xs text-muted-foreground">
                    {slackEnabled
                      ? 'Active'
                      : 'Disabled'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Switch
                  checked={
                    slackEnabled
                  }
                  onCheckedChange={value => {
                    setSlackEnabled(
                      value
                    );

                    toast.success(
                      value
                        ? 'Slack notifications enabled'
                        : 'Slack notifications disabled'
                    );
                  }}
                  onClick={event =>
                    event.stopPropagation()
                  }
                />

                {slackExpanded ? (
                  <ChevronUp className="w-3.5 h-3.5 text-muted-foreground" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
                )}
              </div>
            </div>

            {slackExpanded && (
              <div className="mt-3 space-y-2 pt-3 border-t border-border">
                <Label className="text-xs text-muted-foreground">
                  Webhook URL
                </Label>

                <Input
                  className="h-8 text-xs bg-secondary border-border"
                  placeholder="https://hooks.slack.com/services/..."
                  value={
                    slackWebhook
                  }
                  onChange={event =>
                    setSlackWebhook(
                      event.target
                        .value
                    )
                  }
                />

                <Button
                  size="sm"
                  className="w-full h-7 text-xs"
                  disabled={
                    !slackWebhook
                  }
                  onClick={() => {
                    toast.success(
                      'Slack webhook saved'
                    );

                    setSlackExpanded(
                      false
                    );
                  }}
                >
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
                <p className="text-sm font-medium text-foreground">
                  Dashboard Widgets
                </p>

                <p className="text-xs text-muted-foreground">
                  Summary cards for dashboard
                </p>
              </div>
            </div>

            <div className="space-y-1.5 mb-3">
              {[
                'Compliance Score',
                'Active Alerts',
                'Hire Rate by Gender'
              ].map(
                widget => (
                  <div
                    key={widget}
                    className="flex items-center gap-1.5"
                  >
                    <CheckCircle className="w-3 h-3 text-success flex-shrink-0" />

                    <span className="text-xs text-muted-foreground">
                      {widget}
                    </span>
                  </div>
                )
              )}
            </div>

            <Button
              size="sm"
              className="w-full h-7 text-xs"
              variant={
                widgetsAdded
                  ? 'secondary'
                  : 'default'
              }
              onClick={() => {
                setWidgetsAdded(
                  true
                );

                toast.success(
                  'Summary widgets added to dashboard'
                );
              }}
            >
              {widgetsAdded
                ? '✓ Widgets Added'
                : 'Add to Dashboard'}
            </Button>
          </div>

          {/* Email Alerts */}
          <div className="bg-card border border-border rounded-xl p-4">
            <div
              className="flex items-center justify-between cursor-pointer"
              onClick={() =>
                setEmailExpanded(
                  value =>
                    !value
                )
              }
            >
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-info/10 flex items-center justify-center">
                  <Mail className="w-3.5 h-3.5 text-info" />
                </div>

                <div>
                  <p className="text-sm font-medium text-foreground">
                    Automate Email Alerts
                  </p>

                  <p className="text-xs text-muted-foreground">
                    {emailEnabled
                      ? `${
                          emailFrequency
                            .charAt(
                              0
                            )
                            .toUpperCase() +
                          emailFrequency.slice(
                            1
                          )
                        } digest`
                      : 'Disabled'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Switch
                  checked={
                    emailEnabled
                  }
                  onCheckedChange={value => {
                    setEmailEnabled(
                      value
                    );

                    toast.success(
                      value
                        ? 'Email alerts enabled'
                        : 'Email alerts disabled'
                    );
                  }}
                  onClick={event =>
                    event.stopPropagation()
                  }
                />

                {emailExpanded ? (
                  <ChevronUp className="w-3.5 h-3.5 text-muted-foreground" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
                )}
              </div>
            </div>

            {emailExpanded && (
              <div className="mt-3 space-y-2 pt-3 border-t border-border">
                <div>
                  <Label className="text-xs text-muted-foreground">
                    Recipient Email
                  </Label>

                  <Input
                    className="mt-1 h-8 text-xs bg-secondary border-border"
                    placeholder="hr@company.com"
                    value={
                      emailAddress
                    }
                    onChange={event =>
                      setEmailAddress(
                        event.target
                          .value
                      )
                    }
                  />
                </div>

                <div>
                  <Label className="text-xs text-muted-foreground">
                    Frequency
                  </Label>

                  <Select
                    value={
                      emailFrequency
                    }
                    onValueChange={
                      setEmailFrequency
                    }
                  >
                    <SelectTrigger className="mt-1 h-8 text-xs bg-secondary border-border">
                      <SelectValue />
                    </SelectTrigger>

                    <SelectContent>
                      <SelectItem value="daily">
                        Daily
                      </SelectItem>

                      <SelectItem value="weekly">
                        Weekly
                      </SelectItem>

                      <SelectItem value="monthly">
                        Monthly
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex gap-2">
                  <Button
                    size="sm"
                    className="flex-1 h-7 text-xs"
                    disabled={
                      !emailAddress
                    }
                    onClick={() => {
                      toast.success(
                        `${emailFrequency} email alerts scheduled to ${emailAddress}`
                      );

                      setEmailExpanded(
                        false
                      );
                    }}
                  >
                    Save Schedule
                  </Button>

                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs px-2"
                    disabled={
                      !emailAddress ||
                      sendingDigest
                    }
                    onClick={
                      handleSendDigest
                    }
                  >
                    {sendingDigest ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Send className="w-3 h-3" />
                    )}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {summaryStats.map(
            ({
              label,
              value,
              icon: Icon,
              color
            }) => (
              <div
                key={label}
                className="bg-card border border-border rounded-xl p-4"
              >
                <Icon
                  className={`w-5 h-5 ${color} mb-2`}
                />

                <p className="text-2xl font-bold font-dm">
                  {value}
                </p>

                <p className="text-xs text-muted-foreground mt-0.5">
                  {label}
                </p>
              </div>
            )
          )}
        </div>

        {/* Live Compliance Table */}
        <div className="bg-card border border-border rounded-xl p-5">
          <h3 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
            <Shield className="w-4 h-4 text-primary" />

            Live Compliance Analysis —
            {' '}
            {period}

            <span className="ml-1 text-xs text-muted-foreground font-normal">
              (computed from your actual candidate data)
            </span>
          </h3>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-muted-foreground border-b border-border">
                  <th className="text-left py-2 pr-4 font-medium">
                    Metric
                  </th>

                  <th className="text-left py-2 pr-4 font-medium">
                    Group
                  </th>

                  <th className="text-right py-2 pr-4 font-medium">
                    Value
                  </th>

                  <th className="text-right py-2 pr-4 font-medium">
                    Threshold
                  </th>

                  <th className="text-right py-2 font-medium">
                    Status
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-border/50">
                {metrics.length ===
                0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-8 text-center text-sm text-muted-foreground"
                    >
                      Add candidate data to see live analysis
                    </td>
                  </tr>
                ) : (
                  metrics.map(
                    (row, index) => (
                      <tr
                        key={index}
                        className="hover:bg-secondary/30 transition-colors"
                      >
                        <td className="py-3 pr-4 font-medium text-foreground">
                          {
                            row.metric
                          }
                        </td>

                        <td className="py-3 pr-4 text-muted-foreground">
                          {
                            row.group
                          }
                        </td>

                        <td className="py-3 pr-4 text-right font-mono text-foreground">
                          {
                            row.value
                          }
                        </td>

                        <td className="py-3 pr-4 text-right text-muted-foreground font-mono text-xs">
                          {
                            row.threshold
                          }
                        </td>

                        <td className="py-3 text-right">
                          <span
                            className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                              row.status ===
                              'Compliant'
                                ? 'bg-success/10 text-success'
                                : row.status ===
                                    'Warning'
                                  ? 'bg-warning/10 text-warning'
                                  : 'bg-destructive/10 text-destructive'
                            }`}
                          >
                            {
                              row.status
                            }
                          </span>
                        </td>
                      </tr>
                    )
                  )
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Report Approvals */}
        <ReportApprovalPanel
          metrics={metrics}
          period={period}
          dept={dept}
          candidates={
            filteredCandidates
          }
          alerts={alerts}
        />

        {/* Trend Analysis */}
        <div className="bg-card border border-border rounded-xl p-5">
          <h3 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-primary" />
            Trend Analysis — Last 6 Months
          </h3>

          {trendData.length ===
          0 ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              No valid application dates are available in the candidate data.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div>
                <p className="text-xs text-muted-foreground mb-2">
                  Hire Rate & Applicant Volume
                </p>

                <ResponsiveContainer
                  width="100%"
                  height={160}
                >
                  <LineChart
                    data={
                      trendData
                    }
                    margin={{
                      top: 5,
                      right: 10,
                      left: -20,
                      bottom: 0
                    }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="hsl(var(--border))"
                      vertical={
                        false
                      }
                    />

                    <XAxis
                      dataKey="month"
                      tick={{
                        fontSize: 9,
                        fill: 'hsl(var(--muted-foreground))'
                      }}
                      axisLine={
                        false
                      }
                      tickLine={
                        false
                      }
                    />

                    <YAxis
                      yAxisId="left"
                      tick={{
                        fontSize: 9,
                        fill: 'hsl(var(--muted-foreground))'
                      }}
                      axisLine={
                        false
                      }
                      tickLine={
                        false
                      }
                      unit="%"
                    />

                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      tick={{
                        fontSize: 9,
                        fill: 'hsl(var(--muted-foreground))'
                      }}
                      axisLine={
                        false
                      }
                      tickLine={
                        false
                      }
                    />

                    <Tooltip
                      contentStyle={{
                        background:
                          'hsl(var(--card))',
                        border:
                          '1px solid hsl(var(--border))',
                        borderRadius: 8,
                        fontSize: 11
                      }}
                    />

                    <Legend
                      wrapperStyle={{
                        fontSize: 11,
                        color:
                          'hsl(var(--muted-foreground))'
                      }}
                    />

                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey="Hire Rate"
                      stroke="hsl(var(--chart-1))"
                      strokeWidth={2}
                      dot={{
                        r: 3
                      }}
                      unit="%"
                    />

                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="Applicants"
                      stroke="hsl(var(--chart-2))"
                      strokeWidth={2}
                      dot={{
                        r: 3
                      }}
                      strokeDasharray="4 2"
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              <div>
                <p className="text-xs text-muted-foreground mb-2">
                  Disparate Impact Ratio & Flagged Count
                </p>

                <ResponsiveContainer
                  width="100%"
                  height={160}
                >
                  <LineChart
                    data={
                      trendData
                    }
                    margin={{
                      top: 5,
                      right: 10,
                      left: -20,
                      bottom: 0
                    }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="hsl(var(--border))"
                      vertical={
                        false
                      }
                    />

                    <XAxis
                      dataKey="month"
                      tick={{
                        fontSize: 9,
                        fill: 'hsl(var(--muted-foreground))'
                      }}
                      axisLine={
                        false
                      }
                      tickLine={
                        false
                      }
                    />

                    <YAxis
                      yAxisId="left"
                      tick={{
                        fontSize: 9,
                        fill: 'hsl(var(--muted-foreground))'
                      }}
                      axisLine={
                        false
                      }
                      tickLine={
                        false
                      }
                      unit="%"
                      domain={[
                        0,
                        120
                      ]}
                    />

                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      tick={{
                        fontSize: 9,
                        fill: 'hsl(var(--muted-foreground))'
                      }}
                      axisLine={
                        false
                      }
                      tickLine={
                        false
                      }
                    />

                    <Tooltip
                      contentStyle={{
                        background:
                          'hsl(var(--card))',
                        border:
                          '1px solid hsl(var(--border))',
                        borderRadius: 8,
                        fontSize: 11
                      }}
                    />

                    <Legend
                      wrapperStyle={{
                        fontSize: 11,
                        color:
                          'hsl(var(--muted-foreground))'
                      }}
                    />

                    <ReferenceLine
                      yAxisId="left"
                      y={80}
                      stroke="hsl(var(--destructive))"
                      strokeDasharray="4 2"
                      label={{
                        value:
                          '80% threshold',
                        fontSize: 8,
                        fill:
                          'hsl(var(--destructive))'
                      }}
                    />

                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey="Disparate Impact"
                      stroke="hsl(var(--chart-3))"
                      strokeWidth={2}
                      dot={{
                        r: 3
                      }}
                      unit="%"
                      connectNulls
                    />

                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="Flagged"
                      stroke="hsl(var(--destructive))"
                      strokeWidth={2}
                      dot={{
                        r: 3
                      }}
                      strokeDasharray="4 2"
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          <p className="text-xs text-muted-foreground mt-3 text-center">
            Based on candidates' application_date field. Months with no applications show 0.
          </p>
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Gender */}
          <div className="bg-card border border-border rounded-xl p-5">
            <h3 className="text-sm font-medium text-foreground mb-4">
              Gender Distribution by Department (%)
            </h3>

            <ResponsiveContainer
              width="100%"
              height={220}
            >
              <BarChart
                data={
                  genderChartData
                }
                margin={{
                  top: 5,
                  right: 10,
                  left: -20,
                  bottom: 5
                }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="hsl(var(--border))"
                  vertical={
                    false
                  }
                />

                <XAxis
                  dataKey="dept"
                  tick={{
                    fontSize: 9,
                    fill: 'hsl(var(--muted-foreground))'
                  }}
                  axisLine={
                    false
                  }
                  tickLine={
                    false
                  }
                />

                <YAxis
                  tick={{
                    fontSize: 9,
                    fill: 'hsl(var(--muted-foreground))'
                  }}
                  axisLine={
                    false
                  }
                  tickLine={
                    false
                  }
                  unit="%"
                />

                <Tooltip
                  content={
                    <CustomTooltip />
                  }
                />

                <Bar
                  dataKey="male"
                  name="Male"
                  fill="hsl(var(--chart-1))"
                  radius={[
                    2,
                    2,
                    0,
                    0
                  ]}
                />

                <Bar
                  dataKey="female"
                  name="Female"
                  fill="hsl(var(--chart-2))"
                  radius={[
                    2,
                    2,
                    0,
                    0
                  ]}
                />

                <Bar
                  dataKey="other"
                  name="Non-binary"
                  fill="hsl(var(--chart-3))"
                  radius={[
                    2,
                    2,
                    0,
                    0
                  ]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Ethnicity */}
          <div className="bg-card border border-border rounded-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-medium text-foreground">
                Applicant Pool by Ethnicity
              </h3>

              {!isLivePieData && (
                <span className="text-xs text-muted-foreground bg-secondary px-2 py-0.5 rounded-full">
                  Sample data
                </span>
              )}
            </div>

            <ResponsiveContainer
              width="100%"
              height={220}
            >
              <PieChart>
                <Pie
                  data={
                    ethnicityPieData
                  }
                  cx="50%"
                  cy="50%"
                  innerRadius={
                    55
                  }
                  outerRadius={
                    85
                  }
                  dataKey="value"
                  paddingAngle={
                    3
                  }
                  label={({
                    percent
                  }) =>
                    `${(
                      percent *
                      100
                    ).toFixed(
                      0
                    )}%`
                  }
                  labelLine={
                    false
                  }
                >
                  {ethnicityPieData.map(
                    (_, index) => (
                      <Cell
                        key={
                          index
                        }
                        fill={
                          PIE_COLORS[
                            index %
                              PIE_COLORS.length
                          ]
                        }
                      />
                    )
                  )}
                </Pie>

                <Tooltip
                  content={
                    <PieTooltip />
                  }
                />

                <Legend
                  wrapperStyle={{
                    fontSize: 11,
                    color:
                      'hsl(var(--muted-foreground))'
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Export Template Dialog */}
      {exportTemplateOpen && (
        <Dialog
          open={
            exportTemplateOpen
          }
          onOpenChange={
            setExportTemplateOpen
          }
        >
          <DialogContent className="bg-card border-border max-w-sm">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <ClipboardList className="w-4 h-4" />
                Export Template
              </DialogTitle>
            </DialogHeader>

            <div className="py-2 space-y-2">
              <p className="text-xs text-muted-foreground mb-3">
                Select what data to include in the CSV export.
              </p>

              {Object.entries(
                exportTemplates
              ).map(
                ([
                  key,
                  template
                ]) => (
                  <button
                    key={
                      key
                    }
                    onClick={() =>
                      setSelectedTemplate(
                        key
                      )
                    }
                    className={`w-full text-left p-3 rounded-lg border transition-colors ${
                      selectedTemplate ===
                      key
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border bg-secondary hover:border-primary/40'
                    }`}
                  >
                    <p className="text-sm font-medium">
                      {
                        template.label
                      }
                    </p>

                    <p className="text-xs text-muted-foreground mt-0.5">
                      {key ===
                        'full' &&
                        'All metrics with values, thresholds & status'}

                      {key ===
                        'summary' &&
                        'High-level overview for executives'}

                      {key ===
                        'violations' &&
                        'Only non-compliant & warning metrics'}

                      {key ===
                        'demographics' &&
                        'Selection rate ratio metrics by group'}
                    </p>
                  </button>
                )
              )}
            </div>

            <DialogFooter>
              <Button
                variant="outline"
                onClick={() =>
                  setExportTemplateOpen(
                    false
                  )
                }
              >
                Cancel
              </Button>

              <Button
                onClick={
                  handleExportCSV
                }
              >
                <Download className="w-4 h-4 mr-1" />
                Export
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Snapshot PDF */}
      {snapshotOpen && (
        <DashboardSnapshotPDF
          open={
            snapshotOpen
          }
          onClose={() =>
            setSnapshotOpen(
              false
            )
          }
          candidates={
            candidates
          }
          alerts={
            alerts
          }
        />
      )}

      {/* Full Report */}
      {reportOpen && (
        <BiasReportDocument
          candidates={
            candidates
          }
          metrics={
            metrics
          }
          alerts={
            alerts
          }
          period={
            period
          }
          dept={
            dept
          }
          onClose={() =>
            setReportOpen(
              false
            )
          }
        />
      )}
    </>
  );
}