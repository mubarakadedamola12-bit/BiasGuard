import { GENDERS, ETHNICITIES, AGE_GROUPS, DEPARTMENTS } from '@/lib/taxonomy';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { db } from '@/api/supabaseData';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import BiasIndicator from '@/components/dashboard/BiasIndicator';
import CandidateImport from '@/components/candidates/CandidateImport';
import CandidateEditDialog from '@/components/candidates/CandidateEditDialog';
import CandidateComparison from '@/components/candidates/CandidateComparison';
import {
  Users,
  Search,
  Plus,
  Flag,
  Upload,
  Pencil,
  Trash2,
  ChevronDown,
  ChevronUp,
  X,
  SlidersHorizontal,
  CheckSquare,
  Square,
  Trash,
  GitCompare,
  ArrowUpDown
} from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';

const statusColors = {
  Applied: 'bg-secondary text-muted-foreground',
  Screened: 'bg-info/10 text-info',
  Interviewed: 'bg-warning/10 text-warning',
  Offered: 'bg-accent/10 text-accent',
  Hired: 'bg-success/10 text-success',
  Rejected: 'bg-destructive/10 text-destructive',
};

const riskColors = {
  High: 'text-destructive bg-destructive/10',
  Medium: 'text-warning bg-warning/10',
  Low: 'text-success bg-success/10'
};

const EMPTY_FORM = {
  name: '',
  email: '',
  gender: '',
  ethnicity: '',
  age_group: '',
  department: '',
  job_level: '',
  education_level: '',
  years_experience: '',
  resume_score: '',
  assessment_score: '',
  interview_score: '',
  final_score: '',
  status: 'Applied',
  source: '',
  application_date: '',
  bias_flagged: false,
  bias_flag_reason: '',
  notes: ''
};

const FILTER_DEFAULTS = {
  search: '',
  status: 'All',
  department: 'All',
  gender: 'All',
  ethnicity: 'All',
  age_group: 'All',
  job_level: 'All',
  bias_flag: 'All',
  score_min: '',
  score_max: '',
};

/*
 * Normalize values coming from the CSV/database.
 * This prevents filters from breaking because of small formatting
 * differences such as "18–24" vs "18-24".
 */
const normalizeText = (value) =>
  value == null ? '' : String(value).trim();

const normalizeGender = (value) => {
  const normalized = normalizeText(value).toLowerCase();

  const aliases = {
    m: 'Male',
    male: 'Male',
    man: 'Male',

    f: 'Female',
    female: 'Female',
    woman: 'Female',

    nb: 'Non-binary',
    nonbinary: 'Non-binary',
    'non-binary': 'Non-binary',
    'non binary': 'Non-binary',

    other: 'Other',
  };

  return aliases[normalized] || normalizeText(value);
};

const normalizeAgeGroup = (value) =>
  normalizeText(value)
    .replace(/[–—−]/g, '-')
    .replace(/\s*-\s*/g, '-');

const normalizeStatus = (value) => {
  const normalized = normalizeText(value).toLowerCase();

  const aliases = {
    applied: 'Applied',
    screened: 'Screened',
    interviewed: 'Interviewed',
    offered: 'Offered',
    hired: 'Hired',
    rejected: 'Rejected',
  };

  return aliases[normalized] || normalizeText(value);
};

const toNumberOrNull = (value) => {
  if (value === '' || value == null) return null;

  const number = Number(String(value).replace(/,/g, '').trim());

  return Number.isFinite(number) ? number : null;
};

const getCandidateName = (candidate) =>
  normalizeText(
    candidate?.candidate_name ??
    candidate?.name ??
    candidate?.full_name
  );

const getApplicationDate = (candidate) =>
  candidate?.application_date ??
  candidate?.applied_date ??
  null;

const getBiasFlag = (candidate) => {
  const value = candidate?.bias_flagged ?? candidate?.bias_flag;

  if (typeof value === 'boolean') return value;

  if (typeof value === 'number') return value === 1;

  const normalized = normalizeText(value).toLowerCase();

  return ['true', '1', 'yes', 'y', 'flagged'].includes(normalized);
};

const getFinalScore = (candidate) => {
  const finalScore = toNumberOrNull(candidate?.final_score);

  if (finalScore !== null) return finalScore;

  const assessmentScore = toNumberOrNull(candidate?.assessment_score);

  return assessmentScore;
};

const parseDate = (value) => {
  if (!value) return null;

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
};

const formatApplicationDate = (value) => {
  const date = parseDate(value);

  if (!date) return null;

  return format(date, 'MMM d, yyyy');
};

export default function Candidates() {
  const queryClient = useQueryClient();

  const [filters, setFilters] = useState(FILTER_DEFAULTS);
  const [showFilters, setShowFilters] = useState(false);
  const [selected, setSelected] = useState(null);
  const [selectedRows, setSelectedRows] = useState(new Set());
  const [createOpen, setCreateOpen] = useState(false);
  const [editCandidate, setEditCandidate] = useState(null);
  const [deleteCandidate, setDeleteCandidate] = useState(null);
  const [importOpen, setImportOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  const [sort, setSort] = useState({
    key: 'application_date',
    dir: 'desc'
  });

  const toggleSort = (key) => {
    setSort((previous) => ({
      key,
      dir:
        previous.key === key && previous.dir === 'asc'
          ? 'desc'
          : 'asc'
    }));
  };

  const setFilter = (key, value) => {
    setFilters((previous) => ({
      ...previous,
      [key]: value
    }));
  };

  const resetFilters = () => {
    setFilters(FILTER_DEFAULTS);
  };

  const activeFilterCount = Object.entries(filters)
    .filter(([_, value]) => value !== '' && value !== 'All')
    .length;

  /*
   * Candidate list.
   *
   * We intentionally do not rely on "-applied_date" because the
   * final CSV schema uses application_date.
   */
  const {
    data: candidates = [],
    isLoading
  } = useQuery({
    queryKey: ['candidates'],
    queryFn: async () => {
      const rows = await db.entities.Candidate.list('-application_date');

      return Array.isArray(rows) ? rows : [];
    },
  });

  const createMutation = useMutation({
    mutationFn: (data) => {
      const payload = {
        ...data,

        /*
         * Store the canonical CSV/database field names.
         */
        name: normalizeText(data.name),
        gender: normalizeGender(data.gender),
        age_group: normalizeAgeGroup(data.age_group),
        department: normalizeText(data.department),
        application_date: data.application_date || null,

        years_experience: toNumberOrNull(data.years_experience),
        resume_score: toNumberOrNull(data.resume_score),
        assessment_score: toNumberOrNull(data.assessment_score),
        interview_score: toNumberOrNull(data.interview_score),
        final_score: toNumberOrNull(data.final_score),

        bias_flagged: Boolean(data.bias_flagged),
      };

      /*
       * Do not send the removed role field.
       */
      delete payload.role;
      delete payload.applied_date;
      delete payload.bias_flag;

      return db.entities.Candidate.create(payload);
    },

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['candidates']
      });

      setCreateOpen(false);
      setForm(EMPTY_FORM);

      toast.success('Candidate added');
    },

    onError: (error) => {
      toast.error(
        error?.message || 'Could not add candidate.'
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) =>
      db.entities.Candidate.delete(id),

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['candidates']
      });

      setDeleteCandidate(null);

      toast.success('Candidate deleted');
    },

    onError: (error) => {
      toast.error(
        error?.message || 'Could not delete candidate.'
      );
    },
  });

  const flagMutation = useMutation({
    mutationFn: ({ id, flag, reason }) =>
      db.entities.Candidate.update(id, {
        bias_flagged: flag,
        bias_flag_reason: reason
      }),

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['candidates']
      });
    },

    onError: (error) => {
      toast.error(
        error?.message || 'Could not update bias flag.'
      );
    },
  });

  const bulkDeleteMutation = useMutation({
    mutationFn: async (ids) => {
      for (const id of ids) {
        await db.entities.Candidate.delete(id);
      }
    },

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['candidates']
      });

      setSelectedRows(new Set());

      toast.success('Selected candidates deleted');
    },

    onError: (error) => {
      toast.error(
        error?.message || 'Could not delete selected candidates.'
      );
    },
  });

  const bulkFlagMutation = useMutation({
    mutationFn: async (ids) => {
      for (const id of ids) {
        await db.entities.Candidate.update(id, {
          bias_flagged: true,
          bias_flag_reason: 'Bulk flagged for review'
        });
      }
    },

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['candidates']
      });

      setSelectedRows(new Set());

      toast.success('Selected candidates flagged');
    },

    onError: (error) => {
      toast.error(
        error?.message || 'Could not flag selected candidates.'
      );
    },
  });

  const bulkStatusMutation = useMutation({
    mutationFn: async ({ ids, status }) => {
      for (const id of ids) {
        await db.entities.Candidate.update(id, {
          status
        });
      }
    },

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['candidates']
      });

      setSelectedRows(new Set());

      toast.success('Status updated');
    },

    onError: (error) => {
      toast.error(
        error?.message || 'Could not update status.'
      );
    },
  });

  const toggleRow = (id) => {
    setSelectedRows((previous) => {
      const next = new Set(previous);

      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }

      return next;
    });
  };

  const toggleAll = () => {
    setSelectedRows((previous) =>
      previous.size === filtered.length && filtered.length > 0
        ? new Set()
        : new Set(filtered.map((candidate) => candidate.id))
    );
  };

  const getBiasRisk = (candidate) => {
    const assessmentScore = toNumberOrNull(
      candidate.assessment_score
    );

    const interviewScore = toNumberOrNull(
      candidate.interview_score
    );

    if (
      assessmentScore === null ||
      interviewScore === null
    ) {
      return null;
    }

    const gap = Math.abs(
      assessmentScore - interviewScore
    );

    if (gap > 20) return 'High';

    if (gap > 10) return 'Medium';

    return 'Low';
  };

  const filtered = candidates
    .filter((candidate) => {
      const s = filters;

      const candidateName =
        getCandidateName(candidate).toLowerCase();

      const email =
        normalizeText(candidate.email).toLowerCase();

      const department =
        normalizeText(candidate.department);

      const gender =
        normalizeGender(candidate.gender);

      const ethnicity =
        normalizeText(candidate.ethnicity);

      const ageGroup =
        normalizeAgeGroup(candidate.age_group);

      const jobLevel =
        normalizeText(candidate.job_level);

      const status =
        normalizeStatus(candidate.status);

      const biasFlag =
        getBiasFlag(candidate);

      /*
       * Search only fields that actually exist in the
       * final schema.
       *
       * Role has intentionally been removed.
       */
      if (
        s.search &&
        !candidateName.includes(
          s.search.toLowerCase()
        ) &&
        !email.includes(
          s.search.toLowerCase()
        ) &&
        !department.toLowerCase().includes(
          s.search.toLowerCase()
        )
      ) {
        return false;
      }

      if (
        s.status !== 'All' &&
        status !== s.status
      ) {
        return false;
      }

      if (
        s.department !== 'All' &&
        department !== s.department
      ) {
        return false;
      }

      if (
        s.gender !== 'All' &&
        gender !== normalizeGender(s.gender)
      ) {
        return false;
      }

      if (
        s.ethnicity !== 'All' &&
        ethnicity !== s.ethnicity
      ) {
        return false;
      }

      if (
        s.age_group !== 'All' &&
        ageGroup !== normalizeAgeGroup(s.age_group)
      ) {
        return false;
      }

      if (
        s.job_level !== 'All' &&
        jobLevel !== s.job_level
      ) {
        return false;
      }

      if (
        s.bias_flag === 'Flagged' &&
        !biasFlag
      ) {
        return false;
      }

      if (
        s.bias_flag === 'Not Flagged' &&
        biasFlag
      ) {
        return false;
      }

      const score = getFinalScore(candidate);

      if (
        s.score_min !== '' &&
        score !== null &&
        score < Number(s.score_min)
      ) {
        return false;
      }

      if (
        s.score_max !== '' &&
        score !== null &&
        score > Number(s.score_max)
      ) {
        return false;
      }

      return true;
    })
    .sort((a, b) => {
      const { key, dir } = sort;

      let av;
      let bv;

      if (key === 'name') {
        av = getCandidateName(a);
        bv = getCandidateName(b);
      } else if (key === 'application_date') {
        av =
          parseDate(getApplicationDate(a))?.getTime() ??
          null;

        bv =
          parseDate(getApplicationDate(b))?.getTime() ??
          null;
      } else if (
        [
          'assessment_score',
          'interview_score',
          'resume_score',
          'final_score',
          'years_experience'
        ].includes(key)
      ) {
        av = toNumberOrNull(a[key]);
        bv = toNumberOrNull(b[key]);
      } else {
        av = normalizeText(a[key]).toLowerCase();
        bv = normalizeText(b[key]).toLowerCase();
      }

      /*
       * Keep candidates with missing values at the bottom.
       */
      if (av == null && bv == null) return 0;

      if (av == null) return 1;

      if (bv == null) return -1;

      if (av < bv) {
        return dir === 'asc' ? -1 : 1;
      }

      if (av > bv) {
        return dir === 'asc' ? 1 : -1;
      }

      return 0;
    });

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold font-dm">
            Applicant Data
          </h1>

          <p className="text-muted-foreground text-sm mt-1">
            View, filter, and manage candidate demographic and assessment data
          </p>
        </div>

        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => setImportOpen(true)}
            className="flex items-center gap-2"
          >
            <Upload className="w-4 h-4" />
            Import
          </Button>

          <Button
            size="sm"
            variant="outline"
            onClick={() => setCompareOpen(true)}
            className="flex items-center gap-2"
          >
            <GitCompare className="w-4 h-4" />
            Compare
          </Button>

          <Button
            size="sm"
            onClick={() => setCreateOpen(true)}
            className="flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Add Candidate
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          {
            label: 'Total Applicants',
            value: candidates.length
          },
          {
            label: 'Hired',
            value: candidates.filter(
              (candidate) =>
                normalizeStatus(candidate.status) === 'Hired'
            ).length
          },
          {
            label: 'Rejected',
            value: candidates.filter(
              (candidate) =>
                normalizeStatus(candidate.status) === 'Rejected'
            ).length
          },
          {
            label: 'Bias Flagged',
            value: candidates.filter(
              (candidate) =>
                getBiasFlag(candidate)
            ).length
          },
        ].map(({ label, value }) => (
          <div
            key={label}
            className="bg-card border border-border rounded-xl p-4"
          >
            <p className="text-2xl font-bold font-dm">
              {value}
            </p>

            <p className="text-xs text-muted-foreground mt-0.5">
              {label}
            </p>
          </div>
        ))}
      </div>

      {/* Search + Filter Bar */}
      <div className="space-y-3">
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-48">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />

            <Input
              placeholder="Search name, department, email..."
              value={filters.search}
              onChange={(e) =>
                setFilter('search', e.target.value)
              }
              className="pl-9 bg-secondary border-border"
            />
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowFilters(!showFilters)}
            className="flex items-center gap-2"
          >
            <SlidersHorizontal className="w-4 h-4" />

            Filters

            {activeFilterCount > 0 && (
              <span className="bg-primary text-white text-xs rounded-full w-4 h-4 flex items-center justify-center">
                {activeFilterCount}
              </span>
            )}

            <ChevronDown
              className={`w-3 h-3 transition-transform ${
                showFilters ? 'rotate-180' : ''
              }`}
            />
          </Button>

          {activeFilterCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={resetFilters}
              className="flex items-center gap-1 text-muted-foreground hover:text-foreground"
            >
              <X className="w-3 h-3" />
              Clear all
            </Button>
          )}
        </div>

        {/* Advanced Filters Panel */}
        {showFilters && (
          <div className="bg-card border border-border rounded-xl p-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">

            {[
              {
                key: 'status',
                label: 'Status',
                options: [
                  'All',
                  'Applied',
                  'Screened',
                  'Interviewed',
                  'Offered',
                  'Hired',
                  'Rejected'
                ]
              },
              {
                key: 'department',
                label: 'Department',
                options: [
                  'All',
                  ...DEPARTMENTS
                ]
              },
              {
                key: 'gender',
                label: 'Gender',
                options: [
                  'All',
                  ...GENDERS
                ]
              },
              {
                key: 'ethnicity',
                label: 'Ethnicity',
                options: [
                  'All',
                  ...ETHNICITIES
                ]
              },
              {
                key: 'age_group',
                label: 'Age Group',
                options: [
                  'All',
                  ...AGE_GROUPS
                ]
              },
              {
                key: 'job_level',
                label: 'Job Level',
                options: [
                  'All',
                  'Entry',
                  'Mid',
                  'Senior',
                  'Lead',
                  'Manager',
                  'Director',
                  'VP'
                ]
              },
              {
                key: 'bias_flag',
                label: 'Bias Flag',
                options: [
                  'All',
                  'Flagged',
                  'Not Flagged'
                ]
              },
            ].map(({ key, label, options }) => (
              <div key={key}>
                <Label className="text-xs text-muted-foreground">
                  {label}
                </Label>

                <Select
                  value={filters[key]}
                  onValueChange={(value) =>
                    setFilter(key, value)
                  }
                >
                  <SelectTrigger className="mt-1 h-8 text-xs bg-secondary border-border">
                    <SelectValue />
                  </SelectTrigger>

                  <SelectContent className="z-[9999]">
                    {options.map((option) => (
                      <SelectItem
                        key={option}
                        value={option}
                      >
                        {option}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ))}

            <div>
              <Label className="text-xs text-muted-foreground">
                Score Min
              </Label>

              <Input
                type="number"
                className="mt-1 h-8 text-xs bg-secondary border-border"
                placeholder="0"
                value={filters.score_min}
                onChange={(e) =>
                  setFilter(
                    'score_min',
                    e.target.value
                  )
                }
              />
            </div>

            <div>
              <Label className="text-xs text-muted-foreground">
                Score Max
              </Label>

              <Input
                type="number"
                className="mt-1 h-8 text-xs bg-secondary border-border"
                placeholder="100"
                value={filters.score_max}
                onChange={(e) =>
                  setFilter(
                    'score_max',
                    e.target.value
                  )
                }
              />
            </div>
          </div>
        )}
      </div>

      {/* Results count + Bulk Actions */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <p className="text-xs text-muted-foreground">
          Showing {filtered.length.toLocaleString()} of{' '}
          {candidates.length.toLocaleString()} candidates
        </p>

        {selectedRows.size > 0 && (
          <div className="flex items-center gap-2 bg-card border border-primary/30 rounded-xl px-3 py-2">

            <span className="text-xs font-medium text-primary">
              {selectedRows.size} selected
            </span>

            <div className="w-px h-4 bg-border" />

            <Select
              onValueChange={(value) =>
                bulkStatusMutation.mutate({
                  ids: [...selectedRows],
                  status: value
                })
              }
            >
              <SelectTrigger className="h-7 text-xs w-36 bg-secondary border-border">
                <SelectValue placeholder="Set status…" />
              </SelectTrigger>

              <SelectContent>
                {[
                  'Applied',
                  'Screened',
                  'Interviewed',
                  'Offered',
                  'Hired',
                  'Rejected'
                ].map((status) => (
                  <SelectItem
                    key={status}
                    value={status}
                  >
                    {status}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Button
              size="sm"
              variant="outline"
              className="h-7 text-xs border-warning/40 text-warning hover:bg-warning/10"
              onClick={() =>
                bulkFlagMutation.mutate([
                  ...selectedRows
                ])
              }
            >
              <Flag className="w-3 h-3 mr-1" />
              Flag
            </Button>

            <Button
              size="sm"
              variant="outline"
              className="h-7 text-xs border-destructive/40 text-destructive hover:bg-destructive/10"
              onClick={() =>
                bulkDeleteMutation.mutate([
                  ...selectedRows
                ])
              }
            >
              <Trash className="w-3 h-3 mr-1" />
              Delete
            </Button>

            <button
              onClick={() =>
                setSelectedRows(new Set())
              }
              className="text-muted-foreground hover:text-foreground ml-1"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Table */}
      <div className="bg-card border border-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">

            <thead>
              <tr className="text-xs text-muted-foreground border-b border-border bg-secondary/40">

                <th className="py-3 px-4 w-8">
                  <button
                    onClick={toggleAll}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    {selectedRows.size === filtered.length &&
                    filtered.length > 0 ? (
                      <CheckSquare className="w-4 h-4 text-primary" />
                    ) : (
                      <Square className="w-4 h-4" />
                    )}
                  </button>
                </th>

                {[
                  {
                    label: 'Candidate',
                    key: 'name',
                    align: 'left'
                  },
                  {
                    label: 'Demographics',
                    key: null,
                    align: 'left'
                  },
                  {
                    label: 'Department',
                    key: 'department',
                    align: 'left'
                  },
                  {
                    label: 'Scores',
                    key: 'assessment_score',
                    align: 'center'
                  },
                  {
                    label: 'Bias Risk',
                    key: null,
                    align: 'center'
                  },
                  {
                    label: 'Status',
                    key: 'status',
                    align: 'center'
                  },
                  {
                    label: 'Application Date',
                    key: 'application_date',
                    align: 'center'
                  },
                  {
                    label: 'Actions',
                    key: null,
                    align: 'center'
                  },
                ].map(({ label, key, align }) => (
                  <th
                    key={label}
                    className={`py-3 px-4 font-medium text-${align}`}
                  >
                    {key ? (
                      <button
                        onClick={() =>
                          toggleSort(key)
                        }
                        className="flex items-center gap-1 hover:text-foreground transition-colors group"
                        style={{
                          justifyContent:
                            align === 'center'
                              ? 'center'
                              : 'flex-start'
                        }}
                      >
                        {label}

                        <span className="text-muted-foreground/40 group-hover:text-muted-foreground">
                          {sort.key === key ? (
                            sort.dir === 'asc' ? (
                              <ChevronUp className="w-3 h-3" />
                            ) : (
                              <ChevronDown className="w-3 h-3" />
                            )
                          ) : (
                            <ArrowUpDown className="w-3 h-3" />
                          )}
                        </span>
                      </button>
                    ) : (
                      label
                    )}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y divide-border/40">

              {isLoading ? (
                Array(5)
                  .fill(0)
                  .map((_, index) => (
                    <tr key={index}>
                      <td
                        colSpan={8}
                        className="py-4 px-4"
                      >
                        <div className="h-6 bg-secondary rounded animate-pulse" />
                      </td>
                    </tr>
                  ))
              ) : filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="py-16 text-center"
                  >
                    <Users className="w-10 h-10 text-muted-foreground mx-auto mb-2 opacity-30" />

                    <p className="text-muted-foreground text-sm">
                      No candidates found
                    </p>
                  </td>
                </tr>
              ) : (
                filtered.map((candidate) => {
                  const risk =
                    getBiasRisk(candidate);

                  const biasFlag =
                    getBiasFlag(candidate);

                  const assessmentScore =
                    toNumberOrNull(
                      candidate.assessment_score
                    );

                  const interviewScore =
                    toNumberOrNull(
                      candidate.interview_score
                    );

                  return (
                    <tr
                      key={candidate.id}
                      className={`hover:bg-secondary/20 transition-colors ${
                        selectedRows.has(candidate.id)
                          ? 'bg-primary/5'
                          : ''
                      }`}
                    >

                      <td className="py-3 px-4">
                        <button
                          onClick={() =>
                            toggleRow(candidate.id)
                          }
                          className="text-muted-foreground hover:text-foreground"
                        >
                          {selectedRows.has(
                            candidate.id
                          ) ? (
                            <CheckSquare className="w-4 h-4 text-primary" />
                          ) : (
                            <Square className="w-4 h-4" />
                          )}
                        </button>
                      </td>

                      <td
                        className="py-3 px-4 cursor-pointer"
                        onClick={() =>
                          setSelected(candidate)
                        }
                      >
                        <div className="flex items-center gap-2">

                          {biasFlag && (
                            <Flag className="w-3 h-3 text-destructive flex-shrink-0" />
                          )}

                          <div>
                            <p className="font-medium text-foreground">
                              {getCandidateName(candidate) ||
                                'Unnamed Candidate'}
                            </p>

                            {candidate.email && (
                              <p className="text-xs text-muted-foreground">
                                {candidate.email}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <p className="text-xs text-foreground">
                          {normalizeGender(candidate.gender) ||
                            '—'}
                        </p>

                        <p className="text-xs text-muted-foreground">
                          {normalizeText(candidate.ethnicity) ||
                            '—'}{' '}
                          ·{' '}
                          {normalizeAgeGroup(candidate.age_group) ||
                            '—'}
                        </p>
                      </td>

                      <td className="py-3 px-4">
                        <p className="text-xs text-foreground">
                          {candidate.department || '—'}
                        </p>
                      </td>

                      <td className="py-3 px-4 text-center">
                        <div className="text-xs space-y-0.5">

                          {assessmentScore !== null && (
                            <p>
                              <span className="text-muted-foreground">
                                Assess:
                              </span>{' '}
                              <span className="font-medium">
                                {assessmentScore}
                              </span>
                            </p>
                          )}

                          {interviewScore !== null && (
                            <p>
                              <span className="text-muted-foreground">
                                Interview:
                              </span>{' '}
                              <span className="font-medium">
                                {interviewScore}
                              </span>
                            </p>
                          )}

                          {assessmentScore === null &&
                          interviewScore === null && (
                            <span className="text-muted-foreground">
                              —
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-4 text-center">
                        {risk ? (
                          <span
                            className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                              riskColors[risk]
                            }`}
                          >
                            {risk}
                          </span>
                        ) : (
                          <span className="text-muted-foreground text-xs">
                            —
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-center">
                        <span
                          className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                            statusColors[
                              normalizeStatus(
                                candidate.status
                              )
                            ] || ''
                          }`}
                        >
                          {normalizeStatus(
                            candidate.status
                          ) || '—'}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-center">
                        <span className="text-xs text-muted-foreground">
                          {formatApplicationDate(
                            getApplicationDate(
                              candidate
                            ) || ''
                          ) || '—'}
                        </span>
                      </td>

                      <td className="py-3 px-4">
                        <div className="flex items-center justify-center gap-1">

                          <button
                            onClick={() =>
                              flagMutation.mutate({
                                id: candidate.id,
                                flag: !biasFlag,
                                reason: biasFlag
                                  ? ''
                                  : 'Manual flag by HR'
                              })
                            }
                            className={`p-1.5 rounded-lg transition-colors ${
                              biasFlag
                                ? 'bg-destructive/10 text-destructive'
                                : 'text-muted-foreground hover:text-destructive hover:bg-destructive/10'
                            }`}
                            title="Toggle bias flag"
                          >
                            <Flag className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() =>
                              setEditCandidate(
                                candidate
                              )
                            }
                            className="p-1.5 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
                            title="Edit"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() =>
                              setDeleteCandidate(
                                candidate
                              )
                            }
                            className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>

                        </div>
                      </td>
                    </tr>
                  );
                })
              )}

            </tbody>
          </table>
        </div>
      </div>

      {/* Detail Dialog */}
      {selected && (
        <Dialog
          open={!!selected}
          onOpenChange={() =>
            setSelected(null)
          }
        >
          <DialogContent className="bg-card border-border max-w-lg">

            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">

                {getBiasFlag(selected) && (
                  <Flag className="w-4 h-4 text-destructive" />
                )}

                {getCandidateName(selected)}
              </DialogTitle>
            </DialogHeader>

            <div className="space-y-4 py-2">

              <div className="grid grid-cols-2 gap-3 text-sm">

                {[
                  [
                    'Gender',
                    normalizeGender(selected.gender)
                  ],
                  [
                    'Ethnicity',
                    selected.ethnicity
                  ],
                  [
                    'Age Group',
                    normalizeAgeGroup(
                      selected.age_group
                    )
                  ],
                  [
                    'Education',
                    selected.education_level
                  ],
                  [
                    'Experience',
                    selected.years_experience != null &&
                    selected.years_experience !== ''
                      ? `${selected.years_experience} yrs`
                      : null
                  ],
                  [
                    'Source',
                    selected.source
                  ],
                  [
                    'Department',
                    selected.department
                  ],
                  [
                    'Job Level',
                    selected.job_level
                  ],
                  [
                    'Application Date',
                    formatApplicationDate(
                      getApplicationDate(
                        selected
                      )
                    )
                  ],
                ].map(([label, value]) =>
                  value ? (
                    <div key={label}>
                      <p className="text-xs text-muted-foreground">
                        {label}
                      </p>

                      <p className="font-medium">
                        {value}
                      </p>
                    </div>
                  ) : null
                )}

              </div>

              <div className="space-y-2 pt-2 border-t border-border">

                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Scores
                </p>

                {toNumberOrNull(
                  selected.resume_score
                ) !== null && (
                  <BiasIndicator
                    variant="bar"
                    value={toNumberOrNull(
                      selected.resume_score
                    )}
                    threshold={70}
                    label="Resume Score"
                  />
                )}

                {toNumberOrNull(
                  selected.assessment_score
                ) !== null && (
                  <BiasIndicator
                    variant="bar"
                    value={toNumberOrNull(
                      selected.assessment_score
                    )}
                    threshold={70}
                    label="Assessment Score"
                  />
                )}

                {toNumberOrNull(
                  selected.interview_score
                ) !== null && (
                  <BiasIndicator
                    variant="bar"
                    value={toNumberOrNull(
                      selected.interview_score
                    )}
                    threshold={70}
                    label="Interview Score"
                  />
                )}

                {toNumberOrNull(
                  selected.final_score
                ) !== null && (
                  <BiasIndicator
                    variant="bar"
                    value={toNumberOrNull(
                      selected.final_score
                    )}
                    threshold={70}
                    label="Final Score"
                  />
                )}

              </div>

              {getBiasFlag(selected) && (
                <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-3">

                  <div className="flex items-center gap-2 mb-1">
                    <Flag className="w-3.5 h-3.5 text-destructive" />

                    <span className="text-xs font-semibold text-destructive">
                      Bias Flag Active
                    </span>
                  </div>

                  <p className="text-xs text-destructive/80">
                    {selected.bias_flag_reason ||
                      'Flagged for review'}
                  </p>

                </div>
              )}

            </div>

            <DialogFooter>

              <Button
                variant="outline"
                onClick={() => {
                  setEditCandidate(selected);
                  setSelected(null);
                }}
              >
                Edit
              </Button>

              <Button
                variant="ghost"
                onClick={() =>
                  setSelected(null)
                }
              >
                Close
              </Button>

            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Edit Dialog */}
      {editCandidate && (
        <CandidateEditDialog
          candidate={editCandidate}
          open={!!editCandidate}
          onClose={() =>
            setEditCandidate(null)
          }
          onSaved={() =>
            queryClient.invalidateQueries({
              queryKey: ['candidates']
            })
          }
        />
      )}

      {/* Delete Confirm */}
      {deleteCandidate && (
        <Dialog
          open={!!deleteCandidate}
          onOpenChange={() =>
            setDeleteCandidate(null)
          }
        >
          <DialogContent className="bg-card border-border max-w-sm">

            <DialogHeader>
              <DialogTitle>
                Delete Candidate
              </DialogTitle>
            </DialogHeader>

            <p className="text-sm text-muted-foreground py-2">
              Are you sure you want to delete{' '}
              <span className="text-foreground font-medium">
                {getCandidateName(
                  deleteCandidate
                )}
              </span>
              ? This cannot be undone.
            </p>

            <DialogFooter>

              <Button
                variant="outline"
                onClick={() =>
                  setDeleteCandidate(null)
                }
              >
                Cancel
              </Button>

              <Button
                variant="destructive"
                onClick={() =>
                  deleteMutation.mutate(
                    deleteCandidate.id
                  )
                }
              >
                Delete
              </Button>

            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Create Dialog */}
      <Dialog
        open={createOpen}
        onOpenChange={setCreateOpen}
      >
        <DialogContent className="bg-card border-border max-w-lg max-h-[85vh] overflow-y-auto">

          <DialogHeader>
            <DialogTitle>
              Add New Candidate
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3 py-2">

            <div className="grid grid-cols-2 gap-3">

              {[
                {
                  key: 'name',
                  label: 'Full Name',
                  type: 'text'
                },
                {
                  key: 'email',
                  label: 'Email',
                  type: 'email'
                },
                {
                  key: 'years_experience',
                  label: 'Years Exp',
                  type: 'number'
                },
                {
                  key: 'resume_score',
                  label: 'Resume Score',
                  type: 'number'
                },
                {
                  key: 'assessment_score',
                  label: 'Assessment Score',
                  type: 'number'
                },
                {
                  key: 'interview_score',
                  label: 'Interview Score',
                  type: 'number'
                },
                {
                  key: 'final_score',
                  label: 'Final Score',
                  type: 'number'
                },
                {
                  key: 'application_date',
                  label: 'Application Date',
                  type: 'date'
                },
              ].map(
                ({ key, label, type }) => (
                  <div key={key}>
                    <Label className="text-xs text-muted-foreground">
                      {label}
                    </Label>

                    <Input
                      className="mt-1 bg-secondary border-border h-8 text-sm"
                      type={type}
                      value={form[key]}
                      onChange={(e) =>
                        setForm((previous) => ({
                          ...previous,
                          [key]:
                            e.target.value
                        }))
                      }
                    />
                  </div>
                )
              )}

            </div>

            {[
              {
                key: 'gender',
                label: 'Gender',
                options: GENDERS
              },
              {
                key: 'ethnicity',
                label: 'Ethnicity',
                options: ETHNICITIES
              },
              {
                key: 'age_group',
                label: 'Age Group',
                options: AGE_GROUPS
              },
              {
                key: 'department',
                label: 'Department',
                options: DEPARTMENTS
              },
              {
                key: 'status',
                label: 'Status',
                options: [
                  'Applied',
                  'Screened',
                  'Interviewed',
                  'Offered',
                  'Hired',
                  'Rejected'
                ]
              },
              {
                key: 'source',
                label: 'Source',
                options: [
                  'LinkedIn',
                  'Job Board',
                  'Referral',
                  'Company Website',
                  'Recruiter',
                  'Other'
                ]
              },
            ].map(
              ({
                key,
                label,
                options
              }) => (
                <div key={key}>

                  <Label className="text-xs text-muted-foreground">
                    {label}
                  </Label>

                  <Select
                    value={form[key]}
                    onValueChange={(value) =>
                      setForm(
                        (previous) => ({
                          ...previous,
                          [key]:
                            value
                        })
                      )
                    }
                  >
                    <SelectTrigger className="mt-1 h-8 text-sm bg-secondary border-border">
                      <SelectValue
                        placeholder={`Select ${label}`}
                      />
                    </SelectTrigger>

                    <SelectContent>
                      {options.map(
                        (option) => (
                          <SelectItem
                            key={option}
                            value={option}
                          >
                            {option}
                          </SelectItem>
                        )
                      )}
                    </SelectContent>
                  </Select>

                </div>
              )
            )}

          </div>

          <DialogFooter>

            <Button
              variant="outline"
              onClick={() =>
                setCreateOpen(false)
              }
            >
              Cancel
            </Button>

            <Button
              onClick={() =>
                createMutation.mutate(
                  form
                )
              }
              disabled={
                !normalizeText(
                  form.name
                )
              }
            >
              Add Candidate
            </Button>

          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Import Dialog */}
      <CandidateImport
        open={importOpen}
        onClose={() =>
          setImportOpen(false)
        }
        onImported={() =>
          queryClient.invalidateQueries({
            queryKey: ['candidates']
          })
        }
      />

      {/* Compare Dialog */}
      <CandidateComparison
        open={compareOpen}
        onClose={() =>
          setCompareOpen(false)
        }
        candidates={candidates}
      />

    </div>
  );
}