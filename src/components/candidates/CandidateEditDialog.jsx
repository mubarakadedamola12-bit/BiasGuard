import { GENDERS, ETHNICITIES, AGE_GROUPS, DEPARTMENTS } from '@/lib/taxonomy';
import { useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select';
import { db } from '@/api/supabaseData';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';

/*
 * Fields that use predefined taxonomy values.
 * "role" has intentionally been removed because the
 * final BiasGuard dataset uses Department instead.
 */
const SELECTS = [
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
    key: 'education_level',
    label: 'Education',
    options: [
      'High School',
      'Associate',
      "Bachelor's",
      "Master's",
      'PhD',
      'Other'
    ]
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
  }
];

/*
 * Text / numeric / date fields.
 *
 * application_date is the final CSV field.
 * applied_date is intentionally not used.
 */
const TEXT_FIELDS = [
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
    key: 'phone',
    label: 'Phone',
    type: 'text'
  },
  {
    key: 'recruiter_name',
    label: 'Recruiter',
    type: 'text'
  },
  {
    key: 'years_experience',
    label: 'Years Experience',
    type: 'number',
    min: 0
  },
  {
    key: 'resume_score',
    label: 'Resume Score',
    type: 'number',
    min: 0,
    max: 100
  },
  {
    key: 'assessment_score',
    label: 'Assessment Score',
    type: 'number',
    min: 0,
    max: 100
  },
  {
    key: 'interview_score',
    label: 'Interview Score',
    type: 'number',
    min: 0,
    max: 100
  },
  {
    key: 'final_score',
    label: 'Final Score',
    type: 'number',
    min: 0,
    max: 100
  },
  {
    key: 'application_date',
    label: 'Application Date',
    type: 'date'
  },
  {
    key: 'decision_date',
    label: 'Decision Date',
    type: 'date'
  }
];

/*
 * Converts a value into the format required by
 * <input type="date">.
 */
const formatDateForInput = (value) => {
  if (!value) return '';

  const stringValue = String(value);

  // Already in YYYY-MM-DD format
  if (/^\d{4}-\d{2}-\d{2}$/.test(stringValue)) {
    return stringValue;
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return '';
  }

  return date.toISOString().slice(0, 10);
};

/*
 * Converts imported / existing data into a clean
 * form object.
 *
 * candidate_name is supported as a fallback because
 * the CSV uses candidate_name while the database UI
 * commonly uses name.
 *
 * application_date is the primary field.
 */
const buildForm = (candidate = {}) => {
  return {
    ...candidate,

    name: candidate.name ?? candidate.candidate_name ?? '',
    email: candidate.email ?? '',
    phone: candidate.phone ?? '',
    gender: candidate.gender ?? '',
    ethnicity: candidate.ethnicity ?? '',
    age_group: candidate.age_group ?? '',
    department: candidate.department ?? '',
    education_level: candidate.education_level ?? '',
    recruiter_name: candidate.recruiter_name ?? '',
    status: candidate.status ?? '',
    years_experience: candidate.years_experience ?? '',
    resume_score: candidate.resume_score ?? '',
    assessment_score: candidate.assessment_score ?? '',
    interview_score: candidate.interview_score ?? '',
    final_score: candidate.final_score ?? '',

    application_date: formatDateForInput(
      candidate.application_date ?? candidate.applied_date
    ),

    decision_date: formatDateForInput(candidate.decision_date),

    notes: candidate.notes ?? '',

    /*
     * Keep the final CSV field name as the primary value.
     * The old bias_flag field is supported as a fallback
     * for older database records.
     */
    bias_flagged:
      candidate.bias_flagged ??
      candidate.bias_flag ??
      false
  };
};

/*
 * Normalizes numeric fields before saving.
 */
const NUMERIC_FIELDS = [
  'years_experience',
  'resume_score',
  'assessment_score',
  'interview_score',
  'final_score'
];

/*
 * Converts blank strings to null and valid numeric
 * strings to numbers.
 */
const normalizeNumericValue = (value) => {
  if (value === '' || value === null || value === undefined) {
    return null;
  }

  const number = Number(value);

  return Number.isFinite(number) ? number : null;
};

export default function CandidateEditDialog({
  candidate,
  open,
  onClose,
  onSaved
}) {
  const [form, setForm] = useState(() => buildForm(candidate));
  const [saving, setSaving] = useState(false);

  /*
   * When the selected candidate changes, reset the form.
   * This prevents data from a previously edited candidate
   * from appearing in the next candidate.
   */
  useEffect(() => {
    setForm(buildForm(candidate));
  }, [candidate]);

  const set = (key, value) => {
    setForm((previous) => ({
      ...previous,
      [key]: value
    }));
  };

  const handleSave = async () => {
    if (!candidate?.id) {
      toast.error('Candidate ID is missing.');
      return;
    }

    if (!form.name?.trim()) {
      toast.error('Candidate name is required.');
      return;
    }

    setSaving(true);

    try {
      const payload = {
        ...form,

        /*
         * Make sure the database receives the correct
         * field name used by the final dataset.
         */
        name: form.name.trim(),

        application_date:
          form.application_date === ''
            ? null
            : form.application_date,

        decision_date:
          form.decision_date === ''
            ? null
            : form.decision_date,

        bias_flagged: Boolean(form.bias_flagged)
      };

      /*
       * Convert numeric fields to actual numbers.
       */
      NUMERIC_FIELDS.forEach((key) => {
        payload[key] = normalizeNumericValue(payload[key]);
      });

      /*
       * Do not send obsolete fields from the old schema.
       * In particular, "role" and "applied_date" are removed.
       */
      delete payload.role;
      delete payload.applied_date;

      /*
       * Remove CSV-only candidate_name if it exists
       * alongside the database's name field.
       */
      delete payload.candidate_name;

      /*
       * Keep only the fields used by the current
       * Candidate schema rather than accidentally
       * sending legacy UI fields.
       */
      const allowedFields = [
        'name',
        'email',
        'phone',
        'gender',
        'ethnicity',
        'age_group',
        'department',
        'education_level',
        'recruiter_name',
        'status',
        'years_experience',
        'resume_score',
        'assessment_score',
        'interview_score',
        'final_score',
        'application_date',
        'decision_date',
        'bias_flagged',
        'notes'
      ];

      const cleanPayload = {};

      allowedFields.forEach((key) => {
        if (Object.prototype.hasOwnProperty.call(payload, key)) {
          cleanPayload[key] = payload[key];
        }
      });

      await db.entities.Candidate.update(
        candidate.id,
        cleanPayload
      );

      toast.success('Candidate updated');

      if (onSaved) {
        await onSaved();
      }

      onClose();
    } catch (error) {
      console.error('Candidate update failed:', error);

      toast.error(
        error?.message || 'Could not update candidate.'
      );
    } finally {
      setSaving(false);
    }
  };

  const candidateName =
    form.name ||
    candidate?.name ||
    candidate?.candidate_name ||
    'Candidate';

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="bg-card border-border max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            Edit Candidate — {candidateName}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Text, numeric, and date fields */}
          <div className="grid grid-cols-2 gap-3">
            {TEXT_FIELDS.map(
              ({
                key,
                label,
                type,
                min,
                max
              }) => (
                <div key={key}>
                  <Label className="text-xs text-muted-foreground">
                    {label}
                  </Label>

                  <Input
                    className="mt-1 h-8 text-sm bg-secondary border-border"
                    type={type}
                    min={min}
                    max={max}
                    step={
                      type === 'number'
                        ? 'any'
                        : undefined
                    }
                    value={
                      form[key] === null ||
                      form[key] === undefined
                        ? ''
                        : form[key]
                    }
                    onChange={(event) =>
                      set(key, event.target.value)
                    }
                  />
                </div>
              )
            )}
          </div>

          {/* Select fields */}
          <div className="grid grid-cols-2 gap-3">
            {SELECTS.map(
              ({ key, label, options }) => (
                <div key={key}>
                  <Label className="text-xs text-muted-foreground">
                    {label}
                  </Label>

                  <Select
                    value={form[key] || ''}
                    onValueChange={(value) =>
                      set(key, value)
                    }
                  >
                    <SelectTrigger className="mt-1 h-8 text-sm bg-secondary border-border">
                      <SelectValue
                        placeholder={`Select ${label}`}
                      />
                    </SelectTrigger>

                    <SelectContent>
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
              )
            )}
          </div>

          {/* Bias flag */}
          <div>
            <Label className="text-xs text-muted-foreground">
              Bias Flagged
            </Label>

            <Select
              value={
                form.bias_flagged
                  ? 'true'
                  : 'false'
              }
              onValueChange={(value) =>
                set(
                  'bias_flagged',
                  value === 'true'
                )
              }
            >
              <SelectTrigger className="mt-1 h-8 text-sm bg-secondary border-border">
                <SelectValue />
              </SelectTrigger>

              <SelectContent>
                <SelectItem value="false">
                  No
                </SelectItem>
                <SelectItem value="true">
                  Yes
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Notes */}
          <div>
            <Label className="text-xs text-muted-foreground">
              Notes
            </Label>

            <textarea
              className="mt-1 w-full text-sm bg-secondary border border-border rounded-md p-2 text-foreground resize-none h-20"
              value={form.notes || ''}
              onChange={(event) =>
                set('notes', event.target.value)
              }
              placeholder="Add notes about this candidate..."
            />
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </Button>

          <Button
            onClick={handleSave}
            disabled={saving}
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
                Saving...
              </>
            ) : (
              'Save Changes'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}