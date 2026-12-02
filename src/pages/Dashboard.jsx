import {
  GENDER_ANALYSIS,
  ETHNICITY_ANALYSIS,
  AGE_GROUPS,
  countUnrecognized
} from '@/lib/taxonomy';

import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { db } from '@/api/supabaseData';

import MetricCard from '@/components/dashboard/MetricCard';
import BiasGauge from '@/components/dashboard/BiasGauge';
import BiasIndicator from '@/components/dashboard/BiasIndicator';
import DemographicChart from '@/components/dashboard/DemographicChart';
import RecentAlertsList from '@/components/dashboard/RecentAlertsList';

import {
  Users,
  ShieldAlert,
  CheckCircle,
  BarChart2,
  Activity,
  X,
  Lightbulb,
  Plus
} from 'lucide-react';

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  BarChart,
  Bar,
  Legend
} from 'recharts';

import {
  Link,
  useNavigate
} from 'react-router-dom';


const MIN_GROUP_SIZE = 10;


const SUGGESTIONS = [
  {
    label: 'Add trend analysis chart',
    path: '/reports'
  },
  {
    label: 'Create automated email alerts',
    path: '/reports'
  },
  {
    label: 'Add candidate comparison view',
    path: '/candidates'
  }
];


function normalizeGender(value) {
  if (!value) return '';

  const normalized = String(value)
    .trim()
    .toLowerCase();

  const map = {
    male: 'Male',
    m: 'Male',

    female: 'Female',
    f: 'Female',

    'non-binary': 'Non-binary',
    nonbinary: 'Non-binary',
    'non binary': 'Non-binary',

    other: 'Other',

    unknown: 'Unknown',

    'prefer not to say': 'Prefer not to say',
    prefer_not_to_say: 'Prefer not to say'
  };

  return map[normalized] || value;
}


function normalizeAgeGroup(value) {
  if (!value) return '';

  return String(value)
    .trim()
    .replace(/[–—−]/g, '-')
    .replace(/\s*-\s*/g, '-');
}


function getApplicationDate(candidate) {
  /*
   * Final CSV uses:
   * application_date
   *
   * applied_date is kept as a fallback so older
   * imported records still work.
   */

  return (
    candidate?.application_date ||
    candidate?.applied_date ||
    null
  );
}


function parseApplicationDate(value) {
  if (!value) return null;

  const parsed = new Date(value);

  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return parsed;
}


function getNormalizedGender(candidate) {
  return normalizeGender(candidate?.gender);
}


function getNormalizedAgeGroup(candidate) {
  return normalizeAgeGroup(
    candidate?.age_group
  );
}


function isHired(candidate) {
  return (
    String(candidate?.status || '')
      .trim()
      .toLowerCase() === 'hired'
  );
}


const CustomTooltip = ({
  active,
  payload,
  label
}) => {
  if (!active || !payload?.length) {
    return null;
  }

  return (
    <div className="bg-card border border-border rounded-lg p-3 shadow-xl">

      <p className="text-xs font-medium text-foreground mb-1">
        {label}
      </p>

      {payload.map((entry, i) => (
        <p
          key={i}
          className="text-xs"
          style={{
            color: entry.color
          }}
        >
          {entry.name}:{' '}
          {entry.value}
          {entry.name.includes('Impact')
            ? '%'
            : '%pts'}
        </p>
      ))}

    </div>
  );
};


export default function Dashboard() {
  const navigate = useNavigate();

  const [
    comparisonChart,
    setComparisonChart
  ] = useState(null);

  const [
    dismissedSuggestions,
    setDismissedSuggestions
  ] = useState([]);


  // =========================================================
  // LOAD CANDIDATES
  // =========================================================

  const {
    data: candidates = [],
    isLoading: candidatesLoading,
    error: candidatesError
  } = useQuery({
    queryKey: ['candidates'],
    queryFn: () =>
      db.entities.Candidate.list(),
    refetchInterval: 30000
  });


  // =========================================================
  // LOAD ALERTS
  // =========================================================

  const {
    data: alerts = [],
    isLoading: alertsLoading,
    error: alertsError
  } = useQuery({
    queryKey: ['alerts'],
    queryFn: () =>
      db.entities.BiasAlert.list(),
    refetchInterval: 30000
  });


  const dashboardLoading =
    candidatesLoading ||
    alertsLoading;

  const dashboardError =
    candidatesError ||
    alertsError;


  // =========================================================
  // BASIC METRICS
  // =========================================================

  const activeAlerts =
    alerts.filter(
      alert =>
        alert.status === 'Active'
    ).length;


  const criticalAlerts =
    alerts.filter(
      alert =>
        alert.status === 'Active' &&
        alert.severity === 'Critical'
    ).length;


  const hired =
    candidates.filter(
      candidate =>
        isHired(candidate)
    ).length;


  const totalApplicants =
    candidates.length;


  const unrecognized =
    countUnrecognized(
      candidates
    );


  const hireRate =
    totalApplicants > 0
      ? Math.round(
          (hired /
            totalApplicants) *
            100
        )
      : 0;


  // =========================================================
  // GENDER CHART
  // =========================================================

  const genderData = useMemo(() => {
    return GENDER_ANALYSIS
      .map(gender => {

        const group =
          candidates.filter(
            candidate =>
              getNormalizedGender(
                candidate
              ) === gender
          );

        const total =
          group.length;

        const selected =
          group.filter(
            candidate =>
              isHired(candidate)
          ).length;

        return {
          group: gender,
          applicants: total,
          selected
        };
      })
      .filter(
        data =>
          data.applicants >=
          MIN_GROUP_SIZE
      );
  }, [candidates]);


  // =========================================================
  // ETHNICITY CHART
  // =========================================================

  const ethnicityData = useMemo(() => {
    return ETHNICITY_ANALYSIS
      .map(ethnicity => {

        const group =
          candidates.filter(
            candidate =>
              candidate.ethnicity ===
              ethnicity
          );

        const total =
          group.length;

        const selected =
          group.filter(
            candidate =>
              isHired(candidate)
          ).length;

        return {
          group:
            ethnicity.split('/')[0],

          applicants:
            total,

          selected
        };
      })
      .filter(
        data =>
          data.applicants >=
          MIN_GROUP_SIZE
      );
  }, [candidates]);


  // =========================================================
  // SELECTION RATIO
  // =========================================================

  const selectionRatio = groups => {

    const rates =
      groups
        .filter(
          group =>
            group.length >=
            MIN_GROUP_SIZE
        )
        .map(group => {

          const selected =
            group.filter(
              candidate =>
                isHired(candidate)
            ).length;

          return (
            selected /
            group.length
          );
        });


    /*
     * A selection ratio cannot be calculated
     * unless at least two groups qualify.
     */

    if (rates.length < 2) {
      return null;
    }


    const highest =
      Math.max(...rates);

    const lowest =
      Math.min(...rates);


    if (highest <= 0) {
      return null;
    }


    return Math.round(
      (lowest /
        highest) *
        100
    );
  };


  // =========================================================
  // GROUPS FOR SELECTION RATIOS
  // =========================================================

  const genderGroups =
    GENDER_ANALYSIS.map(
      gender =>
        candidates.filter(
          candidate =>
            getNormalizedGender(
              candidate
            ) === gender
        )
    );


  const ethnicityGroups =
    ETHNICITY_ANALYSIS.map(
      ethnicity =>
        candidates.filter(
          candidate =>
            candidate.ethnicity ===
            ethnicity
        )
    );


  const ageGroups =
    AGE_GROUPS.map(
      ageGroup =>
        candidates.filter(
          candidate =>
            getNormalizedAgeGroup(
              candidate
            ) ===
            normalizeAgeGroup(
              ageGroup
            )
        )
    );


  const genderDI =
    selectionRatio(
      genderGroups
    );


  const ethDI =
    selectionRatio(
      ethnicityGroups
    );


  const ageDI =
    selectionRatio(
      ageGroups
    );


  /*
   * Only calculate an overall fairness
   * value when all three categories
   * are actually available.
   */

  const availableRatios = [
    genderDI,
    ethDI,
    ageDI
  ].filter(
    value =>
      value !== null
  );


  const overallFairness =
    availableRatios.length === 3
      ? Math.round(
          availableRatios.reduce(
            (sum, value) =>
              sum + value,
            0
          ) /
          availableRatios.length
        )
      : null;


  // =========================================================
  // TREND DATA
  // =========================================================
  //
  // IMPORTANT FIX:
  // The final CSV uses application_date.
  //
  // The original dashboard used applied_date
  // and generated the last 6 calendar months
  // from today's date.
  //
  // That causes an older Jan-Aug 2026 CSV
  // to show empty months.
  //
  // This version uses the dates actually
  // contained in the imported dataset.
  // =========================================================

  const trendData = useMemo(() => {

    const datedCandidates =
      candidates
        .map(candidate => ({
          candidate,
          date:
            parseApplicationDate(
              getApplicationDate(
                candidate
              )
            )
        }))
        .filter(item =>
          item.date !== null
        );


    if (
      datedCandidates.length === 0
    ) {
      return [];
    }


    // Find the latest application
    // date in the imported dataset.

    const latestDate =
      new Date(
        Math.max(
          ...datedCandidates.map(
            item =>
              item.date.getTime()
          )
        )
      );


    // Build the six months ending
    // at the latest month represented
    // in the CSV.

    return Array.from(
      {
        length: 6
      },
      (_, index) => {

        const monthsAgo =
          5 - index;

        const monthDate =
          new Date(
            latestDate.getFullYear(),
            latestDate.getMonth() -
              monthsAgo,
            1
          );


        const year =
          monthDate.getFullYear();

        const month =
          monthDate.getMonth();


        const label =
          monthDate.toLocaleDateString(
            'en-US',
            {
              month: 'short'
            }
          );


        const monthCandidates =
          datedCandidates
            .filter(
              item =>
                item.date.getFullYear() ===
                  year &&
                item.date.getMonth() ===
                  month
            )
            .map(
              item =>
                item.candidate
            );


        const maleGroup =
          monthCandidates.filter(
            candidate =>
              getNormalizedGender(
                candidate
              ) === 'Male'
          );


        const femaleGroup =
          monthCandidates.filter(
            candidate =>
              getNormalizedGender(
                candidate
              ) === 'Female'
          );


        const maleRate =
          maleGroup.length
            ? maleGroup.filter(
                candidate =>
                  isHired(candidate)
              ).length /
              maleGroup.length
            : null;


        const femaleRate =
          femaleGroup.length
            ? femaleGroup.filter(
                candidate =>
                  isHired(candidate)
              ).length /
              femaleGroup.length
            : null;


        let disparateImpact =
          null;


        let selectionGap =
          null;


        if (
          maleGroup.length >=
            MIN_GROUP_SIZE &&
          femaleGroup.length >=
            MIN_GROUP_SIZE &&
          maleRate !== null &&
          femaleRate !== null
        ) {

          const highest =
            Math.max(
              maleRate,
              femaleRate
            );

          const lowest =
            Math.min(
              maleRate,
              femaleRate
            );


          if (
            highest > 0
          ) {
            disparateImpact =
              Math.round(
                (lowest /
                  highest) *
                  100
              );
          }


          selectionGap =
            Math.round(
              Math.abs(
                maleRate -
                  femaleRate
              ) *
                100
            );
        }


        return {
          month: label,
          disparateImpact,
          selectionGap
        };
      }
    );

  }, [candidates]);


  // =========================================================
  // GENDER COMPARISON
  // =========================================================

  const genderComparisonData =
    useMemo(() => {

      return GENDER_ANALYSIS
        .map(gender => {

          const group =
            candidates.filter(
              candidate =>
                getNormalizedGender(
                  candidate
                ) === gender
            );


          return {
            group: gender,
            Applied:
              group.length,

            Hired:
              group.filter(
                candidate =>
                  isHired(candidate)
              ).length,

            Rejected:
              group.filter(
                candidate =>
                  String(
                    candidate.status ||
                      ''
                  )
                    .trim()
                    .toLowerCase() ===
                  'rejected'
              ).length
          };
        })
        .filter(
          data =>
            data.Applied >=
            MIN_GROUP_SIZE
        );

    }, [candidates]);


  // =========================================================
  // ETHNICITY COMPARISON
  // =========================================================

  const ethnicityComparisonData =
    useMemo(() => {

      return [
        'White',
        'Black/African American',
        'Hispanic/Latino',
        'Asian'
      ]
        .map(ethnicity => {

          const group =
            candidates.filter(
              candidate =>
                candidate.ethnicity ===
                ethnicity
            );


          const shortName =
            ethnicity.split('/')[0];


          return {
            group:
              shortName,

            Applied:
              group.length,

            Hired:
              group.filter(
                candidate =>
                  isHired(candidate)
              ).length,

            Rejected:
              group.filter(
                candidate =>
                  String(
                    candidate.status ||
                      ''
                  )
                    .trim()
                    .toLowerCase() ===
                  'rejected'
              ).length
          };
        })
        .filter(
          data =>
            data.Applied >=
            MIN_GROUP_SIZE
        );

    }, [candidates]);


  // =========================================================
  // SCORE COMPARISON
  // =========================================================

  const scoreComparisonData =
    useMemo(() => {

      return GENDER_ANALYSIS
        .map(gender => {

          const assessmentGroup =
            candidates.filter(
              candidate =>
                getNormalizedGender(
                  candidate
                ) === gender &&
                Number.isFinite(
                  Number(
                    candidate.assessment_score
                  )
                )
            );


          const interviewGroup =
            candidates.filter(
              candidate =>
                getNormalizedGender(
                  candidate
                ) === gender &&
                Number.isFinite(
                  Number(
                    candidate.interview_score
                  )
                )
            );


          const assessmentAverage =
            assessmentGroup.length
              ? Math.round(
                  assessmentGroup.reduce(
                    (sum, candidate) =>
                      sum +
                      Number(
                        candidate.assessment_score
                      ),
                    0
                  ) /
                  assessmentGroup.length
                )
              : 0;


          const interviewAverage =
            interviewGroup.length
              ? Math.round(
                  interviewGroup.reduce(
                    (sum, candidate) =>
                      sum +
                      Number(
                        candidate.interview_score
                      ),
                    0
                  ) /
                  interviewGroup.length
                )
              : 0;


          return {
            group:
              gender,

            'Assess. Score':
              assessmentAverage,

            'Interview Score':
              interviewAverage
          };
        })
        .filter(data => {

          const groupSize =
            candidates.filter(
              candidate =>
                getNormalizedGender(
                  candidate
                ) ===
                data.group
            ).length;


          return (
            groupSize >=
              MIN_GROUP_SIZE &&
            (
              data['Assess. Score'] >
                0 ||
              data['Interview Score'] >
                0
            )
          );
        });

    }, [candidates]);


  return (
    <div className="space-y-6">

      {/* =====================================================
          PAGE HEADER
      ===================================================== */}

      <div>

        <h1 className="text-2xl font-bold font-dm text-foreground">
          Bias Detection Dashboard
        </h1>

        <p className="text-muted-foreground text-sm mt-1">
          Monitoring of hiring outcomes and selection-rate indicators
        </p>

      </div>


      {/* =====================================================
          ERRORS
      ===================================================== */}

      {dashboardError && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive"
        >
          Could not load dashboard data:{' '}
          {dashboardError.message}
        </div>
      )}


      {/* =====================================================
          LOADING
      ===================================================== */}

      {dashboardLoading && (
        <div className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
          Loading your organization's dashboard data…
        </div>
      )}


      {/* =====================================================
          METRIC CARDS
      ===================================================== */}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">

        <Link to="/candidates">

          <MetricCard
            title="Total Applicants"
            value={totalApplicants}
            subtitle="Click to view candidates"
            icon={Users}
            color="blue"
          />

        </Link>


        <Link to="/alerts">

          <MetricCard
            title="Active Alerts"
            value={activeAlerts}
            subtitle={`${criticalAlerts} critical`}
            icon={ShieldAlert}
            color="red"
            alert={
              criticalAlerts > 0
                ? `${criticalAlerts} critical bias detected`
                : null
            }
          />

        </Link>


        <button
          className="text-left"
          onClick={() =>
            setComparisonChart(
              'gender'
            )
          }
        >

          <MetricCard
            title="Hired Candidates"
            value={hired}
            subtitle={`${candidates.filter(
              candidate =>
                String(
                  candidate.status ||
                    ''
                )
                  .trim()
                  .toLowerCase() ===
                'rejected'
            ).length} rejected · click to compare`}
            icon={BarChart2}
            color="yellow"
          />

        </button>


        <button
          className="text-left"
          onClick={() =>
            setComparisonChart(
              'scores'
            )
          }
        >

          <MetricCard
            title="Hire Rate"
            value={
              totalApplicants
                ? `${hireRate}%`
                : '—'
            }
            subtitle="Click to compare by group"
            icon={CheckCircle}
            color="green"
          />

        </button>

      </div>


      {/* =====================================================
          SUGGESTIONS
      ===================================================== */}

      {dismissedSuggestions.length <
        SUGGESTIONS.length && (

        <div className="bg-card border border-border rounded-xl px-4 py-3">

          <div className="flex items-center gap-2 mb-2">

            <Lightbulb className="w-3.5 h-3.5 text-warning" />

            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Suggestions
            </span>

          </div>


          <div className="flex flex-wrap gap-2">

            {SUGGESTIONS
              .filter(
                (_, index) =>
                  !dismissedSuggestions.includes(
                    index
                  )
              )
              .map(
                suggestion => {

                  const realIndex =
                    SUGGESTIONS.indexOf(
                      suggestion
                    );

                  return (
                    <div
                      key={realIndex}
                      className="flex items-center gap-1"
                    >

                      <button
                        onClick={() =>
                          navigate(
                            suggestion.path
                          )
                        }
                        className="text-sm text-foreground bg-secondary hover:bg-secondary/80 border border-border rounded-xl px-4 py-1.5 transition-colors"
                      >
                        {suggestion.label}
                      </button>


                      <button
                        onClick={() =>
                          setDismissedSuggestions(
                            previous => [
                              ...previous,
                              realIndex
                            ]
                          )
                        }
                        className="text-muted-foreground hover:text-foreground transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5 rotate-45" />
                      </button>

                    </div>
                  );
                }
              )}

          </div>

        </div>
      )}


      {/* =====================================================
          BIAS GAUGES
      ===================================================== */}

      <div>

        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">
          Selection-Rate Screening Ratios
        </h2>


        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">

          <BiasGauge
            value={overallFairness}
            label="Overall Screening Ratio"
            description="Average of available category ratios; shown only when all three are available"
          />

          <BiasGauge
            value={genderDI}
            label="Gender Selection Ratio"
            description="Lowest-to-highest observed group selection rate"
          />

          <BiasGauge
            value={ethDI}
            label="Ethnicity Selection Ratio"
            description="Lowest-to-highest observed group selection rate"
          />

          <BiasGauge
            value={ageDI}
            label="Age Selection Ratio"
            description="Lowest-to-highest observed group selection rate"
          />

        </div>


        {/* =================================================
            LIVE INDICATORS
        ================================================= */}

        <div className="mt-3 bg-card border border-border rounded-xl p-4 flex flex-wrap items-center gap-4">

          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            Live Indicators:
          </span>


          <BiasIndicator
            value={overallFairness}
            threshold={80}
            label="Overall"
            variant="badge"
          />


          <BiasIndicator
            value={genderDI}
            threshold={80}
            label="Gender"
            variant="badge"
          />


          <BiasIndicator
            value={ethDI}
            threshold={80}
            label="Ethnicity"
            variant="badge"
          />


          <BiasIndicator
            value={ageDI}
            threshold={80}
            label="Age"
            variant="badge"
          />


          {unrecognized.any >
            0 && (

            <span className="text-xs text-warning basis-full">

              {unrecognized.any.toLocaleString()}
              {' of '}
              {unrecognized.total.toLocaleString()}
              {' records have a missing or unrecognized '}
              gender
              {' ('}
              {unrecognized.gender.toLocaleString()}
              {'), ethnicity ('}
              {unrecognized.ethnicity.toLocaleString()}
              {') or age group ('}
              {unrecognized.age_group.toLocaleString()}
              {') and are left out of those ratios.'}

            </span>
          )}


          <span className="text-xs text-muted-foreground basis-full">
            Groups with fewer than 10 records are excluded from aggregate ratios. These are screening indicators—not proof of discrimination or legal compliance.
          </span>

        </div>

      </div>


      {/* =====================================================
          DEMOGRAPHIC CHARTS
      ===================================================== */}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

        <button
          className="text-left"
          onClick={() =>
            setComparisonChart(
              'gender'
            )
          }
        >

          <DemographicChart
            data={genderData}
            title="Gender: Applicants vs. Hired (count) — click to drill down"
          />

        </button>


        <button
          className="text-left w-full"
          onClick={() =>
            setComparisonChart(
              'ethnicity'
            )
          }
        >

          <DemographicChart
            data={ethnicityData}
            title="Ethnicity: Applicants vs. Hired (count) — click to drill down"
          />

        </button>

      </div>


      {/* =====================================================
          COMPARISON CHART
      ===================================================== */}

      {comparisonChart && (

        <div className="bg-card border border-primary/30 rounded-xl p-5">

          <div className="flex items-center justify-between mb-4">

            <div className="flex items-center gap-3">

              <div className="flex gap-2">

                {[
                  [
                    'gender',
                    'By Gender'
                  ],
                  [
                    'ethnicity',
                    'By Ethnicity'
                  ],
                  [
                    'scores',
                    'Score Comparison'
                  ]
                ].map(
                  ([key, label]) => (

                    <button
                      key={key}
                      onClick={() =>
                        setComparisonChart(
                          key
                        )
                      }
                      className={`text-xs px-3 py-1.5 rounded-lg font-medium transition-colors ${
                        comparisonChart ===
                        key
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-secondary text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {label}
                    </button>

                  )
                )}

              </div>

            </div>


            <button
              onClick={() =>
                setComparisonChart(
                  null
                )
              }
              className="text-muted-foreground hover:text-foreground"
            >
              <X className="w-4 h-4" />
            </button>

          </div>


          <h3 className="text-sm font-medium text-foreground mb-4">

            {comparisonChart ===
              'gender' &&
              'Hiring Outcomes by Gender'}

            {comparisonChart ===
              'ethnicity' &&
              'Hiring Outcomes by Ethnicity'}

            {comparisonChart ===
              'scores' &&
              'Average Scores by Gender'}

          </h3>


          <ResponsiveContainer
            width="100%"
            height={220}
          >

            <BarChart
              data={
                comparisonChart ===
                'gender'
                  ? genderComparisonData
                  : comparisonChart ===
                    'ethnicity'
                  ? ethnicityComparisonData
                  : scoreComparisonData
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
                vertical={false}
              />


              <XAxis
                dataKey="group"
                tick={{
                  fontSize: 10,
                  fill: 'hsl(var(--muted-foreground))'
                }}
                axisLine={false}
                tickLine={false}
              />


              <YAxis
                tick={{
                  fontSize: 10,
                  fill: 'hsl(var(--muted-foreground))'
                }}
                axisLine={false}
                tickLine={false}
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


              {comparisonChart ===
              'scores' ? (

                <>
                  <Bar
                    dataKey="Assess. Score"
                    fill="hsl(var(--chart-1))"
                    radius={[
                      3,
                      3,
                      0,
                      0
                    ]}
                  />

                  <Bar
                    dataKey="Interview Score"
                    fill="hsl(var(--chart-2))"
                    radius={[
                      3,
                      3,
                      0,
                      0
                    ]}
                  />
                </>

              ) : (

                <>
                  <Bar
                    dataKey="Applied"
                    fill="hsl(var(--chart-1))"
                    radius={[
                      3,
                      3,
                      0,
                      0
                    ]}
                  />

                  <Bar
                    dataKey="Hired"
                    fill="hsl(var(--chart-3))"
                    radius={[
                      3,
                      3,
                      0,
                      0
                    ]}
                  />

                  <Bar
                    dataKey="Rejected"
                    fill="hsl(var(--chart-5))"
                    radius={[
                      3,
                      3,
                      0,
                      0
                    ]}
                  />
                </>

              )}

            </BarChart>

          </ResponsiveContainer>


          <p className="text-xs text-muted-foreground mt-2 text-center">
            Based on{' '}
            {candidates.length}
            {' candidates in your pipeline'}
          </p>

        </div>
      )}


      {/* =====================================================
          TREND + ALERTS
      ===================================================== */}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

        <div className="lg:col-span-2 bg-card border border-border rounded-xl p-5">

          <div className="flex items-center gap-2 mb-4">

            <Activity className="w-4 h-4 text-primary" />

            <h3 className="text-sm font-medium text-foreground">
              Selection-Rate Screening Trend (6 Months)
            </h3>

          </div>


          {trendData.length === 0 ? (

            <div className="h-[200px] flex items-center justify-center text-sm text-muted-foreground">
              No valid application dates are available for trend analysis.
            </div>

          ) : (

            <ResponsiveContainer
              width="100%"
              height={200}
            >

              <LineChart
                data={trendData}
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
                  vertical={false}
                />


                <XAxis
                  dataKey="month"
                  tick={{
                    fontSize: 10,
                    fill:
                      'hsl(var(--muted-foreground))'
                  }}
                  axisLine={false}
                  tickLine={false}
                />


                <YAxis
                  tick={{
                    fontSize: 10,
                    fill:
                      'hsl(var(--muted-foreground))'
                  }}
                  axisLine={false}
                  tickLine={false}
                />


                <Tooltip
                  content={
                    <CustomTooltip />
                  }
                />


                <Line
                  type="monotone"
                  dataKey="disparateImpact"
                  name="Disparate Impact"
                  stroke="hsl(var(--primary))"
                  strokeWidth={2}
                  dot={false}
                  connectNulls={false}
                />


                <Line
                  type="monotone"
                  dataKey="selectionGap"
                  name="Selection Gap"
                  stroke="hsl(var(--accent))"
                  strokeWidth={2}
                  dot={false}
                  strokeDasharray="4 2"
                  connectNulls={false}
                />

              </LineChart>

            </ResponsiveContainer>
          )}


          <div className="flex items-center gap-6 mt-2">

            <div className="flex items-center gap-1.5">

              <div className="w-3 h-0.5 bg-primary rounded" />

              <span className="text-xs text-muted-foreground">
                Disparate Impact %
              </span>

            </div>


            <div className="flex items-center gap-1.5">

              <div
                className="w-3 h-0.5 bg-accent rounded"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(to right, hsl(var(--accent)) 0, hsl(var(--accent)) 4px, transparent 4px, transparent 6px)'
                }}
              />

              <span className="text-xs text-muted-foreground">
                Selection Gap %pts
              </span>

            </div>

          </div>

        </div>


        <RecentAlertsList />

      </div>

    </div>
  );
}