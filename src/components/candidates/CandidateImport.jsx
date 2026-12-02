import { useState, useRef } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { db } from '@/api/supabaseData';
import {
  Upload,
  FileSpreadsheet,
  CheckCircle,
  AlertCircle,
  X,
  Loader2,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  normalizeValue,
  normalizeAgeGroup,
  normalizeGender,
  normalizeEthnicity,
  normalizeDepartment,
  countUnrecognized,
} from '@/lib/taxonomy';

const CHUNK_SIZE = 100;

/*
|--------------------------------------------------------------------------
| CSV PARSER
|--------------------------------------------------------------------------
*/

function parseCSV(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];

    if (char === '"') {
      if (quoted && text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else {
        quoted = !quoted;
      }
    } else if (char === ',' && !quoted) {
      row.push(field.trim());
      field = '';
    } else if (
      (char === '\n' || char === '\r') &&
      !quoted
    ) {
      if (char === '\r' && text[i + 1] === '\n') {
        i += 1;
      }

      row.push(field.trim());

      if (row.some(value => value !== '')) {
        rows.push(row);
      }

      row = [];
      field = '';
    } else {
      field += char;
    }
  }

  row.push(field.trim());

  if (row.some(value => value !== '')) {
    rows.push(row);
  }

  if (rows.length < 2) {
    return [];
  }

  const headers = rows[0].map(header =>
    header
      .replace(/^\uFEFF/, '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
  );

  return rows.slice(1).map(values => {
    const record = {};

    headers.forEach((header, index) => {
      if (
        header &&
        values[index] !== undefined &&
        values[index] !== ''
      ) {
        record[header] = values[index];
      }
    });

    return record;
  });
}

/*
|--------------------------------------------------------------------------
| HELPERS
|--------------------------------------------------------------------------
*/

function getValue(row, ...keys) {
  for (const key of keys) {
    if (
      row[key] !== undefined &&
      row[key] !== null &&
      String(row[key]).trim() !== ''
    ) {
      return row[key];
    }
  }

  return undefined;
}

function toNumber(value) {
  if (
    value === undefined ||
    value === null ||
    String(value).trim() === ''
  ) {
    return null;
  }

  const number = Number(String(value).replace(/,/g, '').trim());

  return Number.isFinite(number) ? number : null;
}

function toBoolean(value) {
  if (typeof value === 'boolean') {
    return value;
  }

  if (value === undefined || value === null) {
    return false;
  }

  const normalized = String(value)
    .trim()
    .toLowerCase();

  return (
    normalized === 'true' ||
    normalized === '1' ||
    normalized === 'yes' ||
    normalized === 'y' ||
    normalized === 'flagged'
  );
}

function normalizeStatus(value) {
  if (!value) {
    return 'Applied';
  }

  const normalized = String(value)
    .trim()
    .toLowerCase();

  const statusMap = {
    applied: 'Applied',
    screened: 'Screened',
    interviewed: 'Interviewed',
    offered: 'Offered',
    hired: 'Hired',
    rejected: 'Rejected',
  };

  return statusMap[normalized] || 'Applied';
}

function normalizeOfferStatus(value) {
  if (!value) {
    return null;
  }

  const normalized = String(value)
    .trim()
    .toLowerCase();

  const offerMap = {
    accepted: 'Accepted',
    pending: 'Pending',
    declined: 'Declined',
    rejected: 'Rejected',
    withdrawn: 'Withdrawn',
    none: 'None',
  };

  return offerMap[normalized] || value;
}

/*
|--------------------------------------------------------------------------
| MAP CSV ROW → FINAL BIASGUARD DATABASE SCHEMA
|--------------------------------------------------------------------------
|
| FINAL SCHEMA:
|
| candidate_name
| gender
| ethnicity
| age_group
| department
| application_date
| assessment_score
| interview_score
| resume_score
| final_score
| years_experience
| education_level
| recruiter_name
| bias_risk
| bias_flagged
| status
| offer_status
|
| IMPORTANT:
| role is intentionally NOT included.
|--------------------------------------------------------------------------
*/

function mapRowToCandidate(row) {
  const candidateName = getValue(
    row,
    'candidate_name',
    'name',
    'full_name'
  );

  const rawGender = getValue(
    row,
    'gender',
    'sex'
  );

  const rawEthnicity = getValue(
    row,
    'ethnicity',
    'race'
  );

  const rawAgeGroup = getValue(
    row,
    'age_group',
    'age'
  );

  const rawDepartment = getValue(
    row,
    'department',
    'role_department'
  );

  const rawApplicationDate = getValue(
    row,
    'application_date',
    'applied_date'
  );

  const candidate = {
    candidate_name: candidateName || 'Unknown',

    gender: rawGender
      ? normalizeGender(rawGender)
      : null,

    ethnicity: rawEthnicity
      ? normalizeEthnicity(rawEthnicity)
      : null,

    age_group: rawAgeGroup
      ? normalizeAgeGroup(rawAgeGroup)
      : null,

    department: rawDepartment
      ? normalizeDepartment(rawDepartment)
      : null,

    application_date: rawApplicationDate || null,

    assessment_score: toNumber(
      getValue(
        row,
        'assessment_score',
        'assessment'
      )
    ),

    interview_score: toNumber(
      getValue(
        row,
        'interview_score',
        'interview'
      )
    ),

    resume_score: toNumber(
      getValue(
        row,
        'resume_score',
        'resume'
      )
    ),

    final_score: toNumber(
      getValue(
        row,
        'final_score',
        'final'
      )
    ),

    years_experience: toNumber(
      getValue(
        row,
        'years_experience',
        'experience',
        'years_exp'
      )
    ),

    education_level: getValue(
      row,
      'education_level',
      'education'
    ) || null,

    recruiter_name: getValue(
      row,
      'recruiter_name',
      'recruiter'
    ) || null,

    bias_risk: toNumber(
      getValue(
        row,
        'bias_risk',
        'bias_score',
        'risk_score'
      )
    ),

    bias_flagged: toBoolean(
      getValue(
        row,
        'bias_flagged',
        'bias_flag',
        'flagged'
      )
    ),

    status: normalizeStatus(
      getValue(
        row,
        'status',
        'application_status'
      )
    ),

    offer_status: normalizeOfferStatus(
      getValue(
        row,
        'offer_status',
        'offer'
      )
    ),
  };

  /*
   * Remove undefined values.
   * This prevents invalid Supabase payloads.
   */
  Object.keys(candidate).forEach(key => {
    if (candidate[key] === undefined) {
      delete candidate[key];
    }
  });

  return candidate;
}

/*
|--------------------------------------------------------------------------
| COMPONENT
|--------------------------------------------------------------------------
*/

export default function CandidateImport({
  open,
  onClose,
  onImported,
}) {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState([]);
  const [parsed, setParsed] = useState([]);
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState(null);

  const fileRef = useRef();

  /*
  |--------------------------------------------------------------------------
  | READ FILE
  |--------------------------------------------------------------------------
  */

  const handleFile = async selectedFile => {
    if (!selectedFile) {
      return;
    }

    setFile(selectedFile);
    setResult(null);
    setProgress(0);

    try {
      const fileName = selectedFile.name.toLowerCase();

      let rows = [];

      /*
       * CSV
       */
      if (
        fileName.endsWith('.csv') ||
        selectedFile.type === 'text/csv'
      ) {
        const text = await selectedFile.text();
        rows = parseCSV(text);
      }

      /*
       * JSON
       */
      else if (fileName.endsWith('.json')) {
        const text = await selectedFile.text();
        const data = JSON.parse(text);

        rows = Array.isArray(data)
          ? data
          : data?.candidates || data?.data || [];

        if (!Array.isArray(rows)) {
          throw new Error(
            'JSON must contain an array of candidate records.'
          );
        }
      }

      /*
       * Excel
       */
      else if (
        fileName.endsWith('.xlsx') ||
        fileName.endsWith('.xls')
      ) {
        throw new Error(
          'Excel files are not supported yet. Export the spreadsheet as CSV first.'
        );
      }

      /*
       * Unsupported
       */
      else {
        throw new Error(
          'Unsupported file format. Please use a CSV or JSON file.'
        );
      }

      if (!rows.length) {
        throw new Error(
          'No candidate rows were found in this file.'
        );
      }

      /*
       * Map every CSV row to the FINAL database schema.
       */
      const mapped = rows
        .map(mapRowToCandidate)
        .filter(
          candidate =>
            candidate.candidate_name &&
            candidate.candidate_name !== 'Unknown'
        );

      if (!mapped.length) {
        throw new Error(
          'No valid candidates were found. Make sure the file contains a candidate_name column.'
        );
      }

      setParsed(mapped);
      setPreview(mapped.slice(0, 5));

      toast.success(
        `Found ${mapped.length} candidate records`
      );
    } catch (error) {
      console.error('CSV import/read error:', error);

      setFile(null);
      setParsed([]);
      setPreview([]);

      toast.error(
        error.message || 'Could not read this file.'
      );
    }
  };

  /*
  |--------------------------------------------------------------------------
  | DRAG & DROP
  |--------------------------------------------------------------------------
  */

  const handleDrop = event => {
    event.preventDefault();

    const droppedFile =
      event.dataTransfer.files?.[0];

    if (droppedFile) {
      handleFile(droppedFile);
    }
  };

  /*
  |--------------------------------------------------------------------------
  | IMPORT INTO SUPABASE
  |--------------------------------------------------------------------------
  */

  const handleImport = async () => {
    if (!parsed.length || importing) {
      return;
    }

    setImporting(true);
    setProgress(0);
    setResult(null);

    let successCount = 0;
    let failCount = 0;
    const failedRows = [];

    try {
      /*
       * Import in smaller chunks.
       * This prevents one huge Supabase request.
       */
      for (
        let i = 0;
        i < parsed.length;
        i += CHUNK_SIZE
      ) {
        const chunk = parsed.slice(
          i,
          i + CHUNK_SIZE
        );

        /*
         * First try bulk insert.
         */
        try {
          await db.entities.Candidate.bulkCreate(
            chunk
          );

          successCount += chunk.length;
        }

        /*
         * If bulk insert fails, retry records individually.
         */
        catch (bulkError) {
          console.error(
            'Bulk insert failed:',
            bulkError
          );

          for (const candidate of chunk) {
            try {
              await db.entities.Candidate.create(
                candidate
              );

              successCount += 1;
            } catch (rowError) {
              failCount += 1;

              failedRows.push({
                candidate,
                error:
                  rowError?.message ||
                  'Unknown database error',
              });

              console.error(
                'Candidate import failed:',
                candidate,
                rowError
              );
            }
          }
        }

        const completed =
          Math.min(
            i + chunk.length,
            parsed.length
          );

        setProgress(
          Math.round(
            (completed / parsed.length) * 100
          )
        );

        /*
         * Give React time to update the progress UI.
         */
        await new Promise(resolve =>
          setTimeout(resolve, 10)
        );
      }

      const finalResult = {
        success: successCount,
        fail: failCount,
        failedRows,
      };

      setResult(finalResult);

      if (successCount > 0) {
        toast.success(
          `Imported ${successCount} of ${parsed.length} candidates`
        );

        /*
         * Refresh Candidates/Dashboard data.
         */
        if (onImported) {
          onImported();
        }
      }

      if (failCount > 0) {
        toast.error(
          `${failCount} candidate${
            failCount === 1 ? '' : 's'
          } could not be imported`
        );
      }
    } catch (error) {
      console.error(
        'Candidate import error:',
        error
      );

      toast.error(
        error?.message ||
          'The candidate import failed.'
      );
    } finally {
      setImporting(false);
    }
  };

  /*
  |--------------------------------------------------------------------------
  | RESET
  |--------------------------------------------------------------------------
  */

  const reset = () => {
    setFile(null);
    setPreview([]);
    setParsed([]);
    setResult(null);
    setProgress(0);

    if (fileRef.current) {
      fileRef.current.value = '';
    }
  };

  /*
  |--------------------------------------------------------------------------
  | TAXONOMY WARNING
  |--------------------------------------------------------------------------
  */

  const unrecognized =
    parsed.length > 0
      ? countUnrecognized(parsed)
      : 0;

  /*
  |--------------------------------------------------------------------------
  | UI
  |--------------------------------------------------------------------------
  */

  return (
    <Dialog
      open={open}
      onOpenChange={nextOpen => {
        if (!nextOpen && !importing) {
          reset();
          onClose();
        }
      }}
    >
      <DialogContent className="bg-card border-border max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-primary" />

            Import Candidates from Spreadsheet
          </DialogTitle>
        </DialogHeader>

        {!file && (
          <div
            onDragOver={event =>
              event.preventDefault()
            }
            onDrop={handleDrop}
            className="border-2 border-dashed border-border rounded-xl p-10 text-center hover:border-primary/50 transition-colors"
          >
            <Upload className="w-10 h-10 mx-auto mb-4 text-muted-foreground" />

            <h3 className="font-semibold text-foreground">
              Drop your CSV file here
            </h3>

            <p className="text-sm text-muted-foreground mt-2">
              or choose a CSV file from your computer
            </p>

            <input
              ref={fileRef}
              type="file"
              accept=".csv,.json"
              className="hidden"
              onChange={event => {
                const selected =
                  event.target.files?.[0];

                if (selected) {
                  handleFile(selected);
                }
              }}
            />

            <Button
              type="button"
              className="mt-5"
              onClick={() =>
                fileRef.current?.click()
              }
            >
              Choose CSV File
            </Button>

            <p className="text-xs text-muted-foreground mt-4">
              CSV or JSON • Max recommended size: 5,000 records
            </p>
          </div>
        )}

        {file && !result && (
          <>
            <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 p-4">
              <div className="flex items-center gap-3">
                <FileSpreadsheet className="w-8 h-8 text-primary" />

                <div>
                  <p className="font-medium">
                    {file.name}
                  </p>

                  <p className="text-xs text-muted-foreground">
                    {parsed.length} candidate records detected
                  </p>
                </div>
              </div>

              {!importing && (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={reset}
                >
                  <X className="w-4 h-4" />
                </Button>
              )}
            </div>

            {unrecognized > 0 && (
              <div className="flex gap-3 rounded-lg border border-yellow-500/30 bg-yellow-500/10 p-4">
                <AlertCircle className="w-5 h-5 text-yellow-500 shrink-0" />

                <div>
                  <p className="font-medium text-yellow-600">
                    Some values need review
                  </p>

                  <p className="text-sm text-muted-foreground mt-1">
                    Some demographic or department values
                    were not recognized by the current
                    BiasGuard taxonomy. The records can
                    still be imported, but those values
                    should be reviewed afterward.
                  </p>
                </div>
              </div>
            )}

            <div>
              <h3 className="text-sm font-semibold mb-3">
                Import Preview
              </h3>

              <div className="rounded-lg border border-border overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-muted/50">
                      <tr>
                        <th className="px-3 py-2 text-left">
                          Candidate
                        </th>

                        <th className="px-3 py-2 text-left">
                          Gender
                        </th>

                        <th className="px-3 py-2 text-left">
                          Ethnicity
                        </th>

                        <th className="px-3 py-2 text-left">
                          Age
                        </th>

                        <th className="px-3 py-2 text-left">
                          Department
                        </th>

                        <th className="px-3 py-2 text-left">
                          Final Score
                        </th>

                        <th className="px-3 py-2 text-left">
                          Status
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {preview.map(
                        (candidate, index) => (
                          <tr
                            key={index}
                            className="border-t border-border"
                          >
                            <td className="px-3 py-2">
                              {candidate.candidate_name}
                            </td>

                            <td className="px-3 py-2">
                              {candidate.gender || '—'}
                            </td>

                            <td className="px-3 py-2">
                              {candidate.ethnicity || '—'}
                            </td>

                            <td className="px-3 py-2">
                              {candidate.age_group || '—'}
                            </td>

                            <td className="px-3 py-2">
                              {candidate.department || '—'}
                            </td>

                            <td className="px-3 py-2">
                              {candidate.final_score ??
                                '—'}
                            </td>

                            <td className="px-3 py-2">
                              {candidate.status}
                            </td>
                          </tr>
                        )
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {importing && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span>
                    Importing candidates...
                  </span>

                  <span>
                    {progress}%
                  </span>
                </div>

                <div className="h-2 rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full bg-primary transition-all"
                    style={{
                      width: `${progress}%`,
                    }}
                  />
                </div>
              </div>
            )}
          </>
        )}

        {result && (
          <div className="space-y-5">
            <div className="flex flex-col items-center text-center py-5">
              {result.fail === 0 ? (
                <CheckCircle className="w-14 h-14 text-green-500 mb-4" />
              ) : (
                <AlertCircle className="w-14 h-14 text-yellow-500 mb-4" />
              )}

              <h3 className="text-lg font-semibold">
                Import Complete
              </h3>

              <p className="text-sm text-muted-foreground mt-2">
                {result.success} candidate
                {result.success === 1
                  ? ''
                  : 's'} imported successfully.
              </p>

              {result.fail > 0 && (
                <p className="text-sm text-destructive mt-1">
                  {result.fail} candidate
                  {result.fail === 1
                    ? ''
                    : 's'} failed to import.
                </p>
              )}
            </div>

            {result.fail > 0 &&
              result.failedRows?.length > 0 && (
                <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4">
                  <p className="font-semibold text-sm mb-2">
                    Failed records
                  </p>

                  <div className="max-h-48 overflow-y-auto space-y-2">
                    {result.failedRows
                      .slice(0, 20)
                      .map((item, index) => (
                        <div
                          key={index}
                          className="text-xs border-b border-border pb-2"
                        >
                          <p className="font-medium">
                            {item.candidate
                              ?.candidate_name ||
                              'Unknown candidate'}
                          </p>

                          <p className="text-destructive mt-1">
                            {item.error}
                          </p>
                        </div>
                      ))}
                  </div>

                  {result.failedRows.length >
                    20 && (
                    <p className="text-xs text-muted-foreground mt-3">
                      Showing the first 20 failed
                      records.
                    </p>
                  )}
                </div>
              )}
          </div>
        )}

        <DialogFooter>
          {!result && (
            <>
              <Button
                variant="outline"
                onClick={() => {
                  if (!importing) {
                    reset();
                    onClose();
                  }
                }}
                disabled={importing}
              >
                Cancel
              </Button>

              <Button
                onClick={handleImport}
                disabled={
                  !parsed.length || importing
                }
              >
                {importing ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Importing {progress}%
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4 mr-2" />
                    Import {parsed.length} Candidates
                  </>
                )}
              </Button>
            </>
          )}

          {result && (
            <Button
              onClick={() => {
                reset();
                onClose();
              }}
            >
              Done
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}