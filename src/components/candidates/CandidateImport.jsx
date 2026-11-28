import { useState, useRef } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { db } from '@/api/supabaseData';
import { Upload, FileSpreadsheet, CheckCircle, AlertCircle, X, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

const CHUNK_SIZE = 500; // process 500 rows at a time for large files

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
    } else if ((char === '\\n' || char === '\\r') && !quoted) {
      if (char === '\\r' && text[i + 1] === '\\n') i += 1;
      row.push(field.trim());
      if (row.some(value => value !== '')) rows.push(row);
      row = [];
      field = '';
    } else {
      field += char;
    }
  }
  row.push(field.trim());
  if (row.some(value => value !== '')) rows.push(row);
  if (rows.length < 2) return [];

  const headers = rows[0].map(header =>
    header.replace(/^\uFEFF/, '').trim().toLowerCase().replace(/\s+/g, '_')
  );
  return rows.slice(1).map(values => {
    const record = {};
    headers.forEach((header, index) => {
      if (header && values[index] !== undefined && values[index] !== '') record[header] = values[index];
    });
    return record;
  });
}

function mapRowToCandidate(row) {
  const statusMap = { applied: 'Applied', screened: 'Screened', interviewed: 'Interviewed', offered: 'Offered', hired: 'Hired', rejected: 'Rejected' };
  const genderMap = { male: 'Male', female: 'Female', 'm': 'Male', 'f': 'Female', 'non-binary': 'Non-binary' };
  const get = (...keys) => { for (const k of keys) { if (row[k] !== undefined) return row[k]; } return undefined; };

  const candidate = { name: get('name', 'full_name', 'candidate_name') || 'Unknown', status: 'Applied' };
  const rawStatus = get('status', 'application_status');
  if (rawStatus) candidate.status = statusMap[rawStatus.toLowerCase()] || 'Applied';
  const rawGender = get('gender', 'sex');
  if (rawGender) candidate.gender = genderMap[rawGender.toLowerCase()] || rawGender;

  const directFields = ['email', 'phone', 'ethnicity', 'age_group', 'role', 'department', 'job_level',
    'education_level', 'source', 'recruiter_name', 'applied_date', 'decision_date', 'notes', 'bias_flag_reason'];
  directFields.forEach(f => { const v = get(f); if (v) candidate[f] = v; });

  const numFields = [['years_experience', 'experience', 'years_exp'], ['resume_score', 'resume'], ['assessment_score', 'assessment'], ['interview_score', 'interview'], ['final_score', 'final']];
  numFields.forEach(([main, ...alts]) => { const v = get(main, ...alts); if (v && !isNaN(parseFloat(v))) candidate[main] = parseFloat(v); });

  const biasFlag = get('bias_flag', 'flagged');
  if (biasFlag !== undefined) candidate.bias_flag = biasFlag === true || biasFlag === 'true' || biasFlag === '1';

  return candidate;
}

export default function CandidateImport({ open, onClose, onImported }) {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState([]);
  const [parsed, setParsed] = useState([]);
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState(null);
  const fileRef = useRef();

  const handleFile = async (f) => {
    setFile(f); setResult(null); setProgress(0);
    const fileName = f.name.toLowerCase();
    try {
    const isCSV = fileName.endsWith('.csv') || f.type === 'text/csv';
    const isJSON = fileName.endsWith('.json');

    let rows = [];
    if (isCSV) {
      const text = await f.text();
      rows = parseCSV(text);
    } else if (isJSON) {
      const text = await f.text();
      const data = JSON.parse(text);
      rows = Array.isArray(data) ? data : data?.candidates || data?.data || [];
      if (!Array.isArray(rows)) throw new Error('JSON must be an array of candidate records or contain a candidates array.');
    } else if (fileName.endsWith('.xlsx') || fileName.endsWith('.xls')) {
      unsupportedSpreadsheetMessage();
      setFile(null);
      return;
    } else {
      toast.error('Unsupported format. Please use CSV or JSON.');
      setFile(null);
      return;
    }

    if (!Array.isArray(rows) || rows.length === 0) {
      toast.error('No candidate rows were found. Check the file headers and data.');
      setFile(null);
      return;
    }
    const mapped = rows.map(mapRowToCandidate).filter(candidate => candidate.name && candidate.name !== 'Unknown');
    if (!mapped.length) {
      toast.error('No valid candidate names were found. Include a name, full_name, or candidate_name column.');
      setFile(null);
      return;
    }
    setParsed(mapped);
    setPreview(mapped.slice(0, 5));
    } catch (error) {
      setFile(null);
      toast.error(error.message || 'Could not read this file.');
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    const f = e.dataTransfer.files[0];
    if (f) handleFile(f);
  };

  const handleImport = async () => {
    if (!parsed.length) return;
    setImporting(true);
    let successCount = 0; let failCount = 0;

    // Chunk processing for large datasets
    for (let i = 0; i < parsed.length; i += CHUNK_SIZE) {
      const chunk = parsed.slice(i, i + CHUNK_SIZE);
      try {
        await db.entities.Candidate.bulkCreate(chunk);
        successCount += chunk.length;
      } catch {
        // Try one by one if bulk fails
        for (const c of chunk) {
          try { await db.entities.Candidate.create(c); successCount++; }
          catch { failCount++; }
        }
      }
      setProgress(Math.round(((i + chunk.length) / parsed.length) * 100));
      // Yield to UI thread between chunks
      await new Promise(r => setTimeout(r, 10));
    }

    setImporting(false);
    setResult({ success: successCount, fail: failCount });
    if (successCount > 0) { onImported(); toast.success(`Imported ${successCount} candidates`); }
  };

  const reset = () => { setFile(null); setPreview([]); setParsed([]); setResult(null); setProgress(0); };

  return (
    <Dialog open={open} onOpenChange={() => { reset(); onClose(); }}>
      <DialogContent className="bg-card border-border max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-primary" /> Import Candidates from Spreadsheet
          </DialogTitle>
        </DialogHeader>

        {!file ? (
          <div
            onDrop={handleDrop} onDragOver={e => e.preventDefault()}
            className="border-2 border-dashed border-border rounded-xl p-10 text-center cursor-pointer hover:border-primary/50 transition-colors"
            onClick={() => fileRef.current.click()}
          >
            <Upload className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
            <p className="text-foreground font-medium">Drop your file here or click to browse</p>
            <p className="text-muted-foreground text-sm mt-1">Supports CSV, JSON · Large files (millions of rows) supported</p>
            <p className="text-xs text-muted-foreground/60 mt-2">For Excel (.xlsx), export as CSV first from Excel/Google Sheets</p>
            <input ref={fileRef} type="file" className="hidden" accept=".csv,.json,.tsv" onChange={e => e.target.files[0] && handleFile(e.target.files[0])} />
          </div>
        ) : (
          <div className="space-y-4">
            {/* File info */}
            <div className="flex items-center gap-3 bg-secondary rounded-lg p-3">
              <FileSpreadsheet className="w-5 h-5 text-primary flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{file.name}</p>
                <p className="text-xs text-muted-foreground">{(file.size / 1024 / 1024).toFixed(2)} MB · {parsed.length.toLocaleString()} rows detected</p>
              </div>
              <button onClick={reset} className="text-muted-foreground hover:text-foreground"><X className="w-4 h-4" /></button>
            </div>

            {/* Preview */}
            {preview.length > 0 && (
              <div>
                <p className="text-xs text-muted-foreground mb-2 font-medium">Preview (first 5 rows):</p>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border border-border rounded-lg overflow-hidden">
                    <thead>
                      <tr className="bg-secondary text-muted-foreground">
                        {['Name','Status','Gender','Department','Role'].map(h => <th key={h} className="text-left px-2 py-1.5 font-medium">{h}</th>)}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50">
                      {preview.map((r, i) => (
                        <tr key={i} className="hover:bg-secondary/40">
                          <td className="px-2 py-1.5">{r.name}</td>
                          <td className="px-2 py-1.5">{r.status}</td>
                          <td className="px-2 py-1.5">{r.gender || '—'}</td>
                          <td className="px-2 py-1.5">{r.department || '—'}</td>
                          <td className="px-2 py-1.5">{r.role || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Progress */}
            {importing && (
              <div className="space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground">Importing {parsed.length.toLocaleString()} records...</span>
                  <span className="font-medium">{progress}%</span>
                </div>
                <div className="h-2 bg-secondary rounded-full overflow-hidden">
                  <div className="h-full bg-primary rounded-full transition-all duration-300" style={{ width: `${progress}%` }} />
                </div>
              </div>
            )}

            {/* Result */}
            {result && (
              <div className={`flex items-center gap-3 p-3 rounded-lg ${result.fail === 0 ? 'bg-success/10 border border-success/20' : 'bg-warning/10 border border-warning/20'}`}>
                {result.fail === 0 ? <CheckCircle className="w-5 h-5 text-success" /> : <AlertCircle className="w-5 h-5 text-warning" />}
                <div>
                  <p className="text-sm font-medium">{result.success.toLocaleString()} candidates imported successfully</p>
                  {result.fail > 0 && <p className="text-xs text-muted-foreground">{result.fail} rows failed to import</p>}
                </div>
              </div>
            )}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => { reset(); onClose(); }}>Close</Button>
          {parsed.length > 0 && !result && (
            <Button onClick={handleImport} disabled={importing} className="flex items-center gap-2">
              {importing ? <><Loader2 className="w-4 h-4 animate-spin" /> Importing...</> : <><Upload className="w-4 h-4" /> Import {parsed.length.toLocaleString()} Candidates</>}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}