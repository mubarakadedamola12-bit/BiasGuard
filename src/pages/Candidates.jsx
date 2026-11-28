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
import { Users, Search, Plus, Flag, Upload, Pencil, Trash2, ChevronDown, ChevronUp, X, SlidersHorizontal, CheckSquare, Square, Trash, GitCompare, ArrowUpDown } from 'lucide-react';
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

const riskColors = { High: 'text-destructive bg-destructive/10', Medium: 'text-warning bg-warning/10', Low: 'text-success bg-success/10' };

const EMPTY_FORM = {
  name: '', email: '', gender: '', ethnicity: '', age_group: '', role: '', department: '',
  job_level: '', education_level: '', years_experience: '', resume_score: '', assessment_score: '',
  interview_score: '', status: 'Applied', source: '', applied_date: '', bias_flag: false, notes: ''
};

const FILTER_DEFAULTS = {
  search: '', status: 'All', department: 'All', gender: 'All', ethnicity: 'All',
  age_group: 'All', job_level: 'All', bias_flag: 'All', score_min: '', score_max: '',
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
  const [sort, setSort] = useState({ key: 'applied_date', dir: 'desc' });

  const toggleSort = (key) => setSort(prev => ({ key, dir: prev.key === key && prev.dir === 'asc' ? 'desc' : 'asc' }));

  const setFilter = (key, val) => setFilters(p => ({ ...p, [key]: val }));
  const resetFilters = () => setFilters(FILTER_DEFAULTS);
  const activeFilterCount = Object.entries(filters).filter(([k, v]) => v !== '' && v !== 'All').length;

  const { data: candidates = [], isLoading } = useQuery({
    queryKey: ['candidates'],
    queryFn: () => db.entities.Candidate.list('-applied_date'),
  });

  const createMutation = useMutation({
    mutationFn: (data) => {
      const payload = { ...data };
      ['years_experience', 'resume_score', 'assessment_score', 'interview_score', 'final_score'].forEach(key => {
        payload[key] = payload[key] === '' || payload[key] == null ? null : Number(payload[key]);
      });
      return db.entities.Candidate.create(payload);
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['candidates'] }); setCreateOpen(false); setForm(EMPTY_FORM); toast.success('Candidate added'); },
    onError: (error) => toast.error(error.message || 'Could not add candidate.'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => db.entities.Candidate.delete(id),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['candidates'] }); setDeleteCandidate(null); toast.success('Candidate deleted'); },
  });

  const flagMutation = useMutation({
    mutationFn: ({ id, flag, reason }) => db.entities.Candidate.update(id, { bias_flag: flag, bias_flag_reason: reason }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['candidates'] }),
  });

  const bulkDeleteMutation = useMutation({
    mutationFn: async (ids) => { for (const id of ids) await db.entities.Candidate.delete(id); },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['candidates'] }); setSelectedRows(new Set()); toast.success('Selected candidates deleted'); },
  });

  const bulkFlagMutation = useMutation({
    mutationFn: async (ids) => { for (const id of ids) await db.entities.Candidate.update(id, { bias_flag: true, bias_flag_reason: 'Bulk flagged for review' }); },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['candidates'] }); setSelectedRows(new Set()); toast.success('Selected candidates flagged'); },
  });

  const bulkStatusMutation = useMutation({
    mutationFn: async ({ ids, status }) => { for (const id of ids) await db.entities.Candidate.update(id, { status }); },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['candidates'] }); setSelectedRows(new Set()); toast.success('Status updated'); },
  });

  const toggleRow = (id) => setSelectedRows(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const toggleAll = () => setSelectedRows(prev => prev.size === filtered.length ? new Set() : new Set(filtered.map(c => c.id)));

  const getBiasRisk = (c) => {
    if (c.assessment_score == null || c.interview_score == null) return null;
    const gap = Math.abs(c.assessment_score - c.interview_score);
    if (gap > 20) return 'High';
    if (gap > 10) return 'Medium';
    return 'Low';
  };

  const filtered = candidates.filter(c => {
    const s = filters;
    if (s.search && !c.name?.toLowerCase().includes(s.search.toLowerCase()) && !c.role?.toLowerCase().includes(s.search.toLowerCase()) && !c.email?.toLowerCase().includes(s.search.toLowerCase())) return false;
    if (s.status !== 'All' && c.status !== s.status) return false;
    if (s.department !== 'All' && c.department !== s.department) return false;
    if (s.gender !== 'All' && c.gender !== s.gender) return false;
    if (s.ethnicity !== 'All' && c.ethnicity !== s.ethnicity) return false;
    if (s.age_group !== 'All' && c.age_group !== s.age_group) return false;
    if (s.job_level !== 'All' && c.job_level !== s.job_level) return false;
    if (s.bias_flag === 'Flagged' && !c.bias_flag) return false;
    if (s.bias_flag === 'Not Flagged' && c.bias_flag) return false;
    const score = c.final_score ?? c.assessment_score ?? null;
    if (s.score_min && score !== null && score < parseFloat(s.score_min)) return false;
    if (s.score_max && score !== null && score > parseFloat(s.score_max)) return false;
    return true;
  }).sort((a, b) => {
    const { key, dir } = sort;
    let av = a[key], bv = b[key];
    if (av == null) return 1;
    if (bv == null) return -1;
    if (typeof av === 'string') av = av.toLowerCase(), bv = bv.toLowerCase();
    return dir === 'asc' ? (av > bv ? 1 : -1) : (av < bv ? 1 : -1);
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold font-dm">Applicant Data</h1>
          <p className="text-muted-foreground text-sm mt-1">View, filter, and manage candidate demographic and assessment data</p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => setImportOpen(true)} className="flex items-center gap-2">
            <Upload className="w-4 h-4" /> Import
          </Button>
          <Button size="sm" variant="outline" onClick={() => setCompareOpen(true)} className="flex items-center gap-2">
            <GitCompare className="w-4 h-4" /> Compare
          </Button>
          <Button size="sm" onClick={() => setCreateOpen(true)} className="flex items-center gap-2">
            <Plus className="w-4 h-4" /> Add Candidate
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Total Applicants', value: candidates.length },
          { label: 'Hired', value: candidates.filter(c => c.status === 'Hired').length },
          { label: 'Rejected', value: candidates.filter(c => c.status === 'Rejected').length },
          { label: 'Bias Flagged', value: candidates.filter(c => c.bias_flag).length },
        ].map(({ label, value }) => (
          <div key={label} className="bg-card border border-border rounded-xl p-4">
            <p className="text-2xl font-bold font-dm">{value}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{label}</p>
          </div>
        ))}
      </div>

      {/* Search + Filter Bar */}
      <div className="space-y-3">
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-48">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input placeholder="Search name, role, email..." value={filters.search} onChange={e => setFilter('search', e.target.value)} className="pl-9 bg-secondary border-border" />
          </div>
          <Button variant="outline" size="sm" onClick={() => setShowFilters(!showFilters)} className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4" />
            Filters {activeFilterCount > 0 && <span className="bg-primary text-white text-xs rounded-full w-4 h-4 flex items-center justify-center">{activeFilterCount}</span>}
            <ChevronDown className={`w-3 h-3 transition-transform ${showFilters ? 'rotate-180' : ''}`} />
          </Button>
          {activeFilterCount > 0 && (
            <Button variant="ghost" size="sm" onClick={resetFilters} className="flex items-center gap-1 text-muted-foreground hover:text-foreground">
              <X className="w-3 h-3" /> Clear all
            </Button>
          )}
        </div>

        {/* Advanced Filters Panel */}
        {showFilters && (
          <div className="bg-card border border-border rounded-xl p-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {[
              { key: 'status', label: 'Status', options: ['All','Applied','Screened','Interviewed','Offered','Hired','Rejected'] },
              { key: 'department', label: 'Department', options: ['All','Engineering','Marketing','Finance','Operations','HR','Sales','Legal','Product'] },
              { key: 'gender', label: 'Gender', options: ['All','Male','Female','Non-binary','Prefer not to say'] },
              { key: 'ethnicity', label: 'Ethnicity', options: ['All','White','Black/African American','Hispanic/Latino','Asian','Native American','Pacific Islander','Two or more races','Prefer not to say'] },
              { key: 'age_group', label: 'Age Group', options: ['All','18-25','26-35','36-45','46-55','55+'] },
              { key: 'job_level', label: 'Job Level', options: ['All','Entry','Mid','Senior','Lead','Manager','Director','VP'] },
              { key: 'bias_flag', label: 'Bias Flag', options: ['All','Flagged','Not Flagged'] },
            ].map(({ key, label, options }) => (
              <div key={key}>
                <Label className="text-xs text-muted-foreground">{label}</Label>
                <Select value={filters[key]} onValueChange={v => setFilter(key, v)}>
                  <SelectTrigger className="mt-1 h-8 text-xs bg-secondary border-border"><SelectValue /></SelectTrigger>
                  <SelectContent className="z-[9999]">{options.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            ))}
            <div>
              <Label className="text-xs text-muted-foreground">Score Min</Label>
              <Input type="number" className="mt-1 h-8 text-xs bg-secondary border-border" placeholder="0" value={filters.score_min} onChange={e => setFilter('score_min', e.target.value)} />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Score Max</Label>
              <Input type="number" className="mt-1 h-8 text-xs bg-secondary border-border" placeholder="100" value={filters.score_max} onChange={e => setFilter('score_max', e.target.value)} />
            </div>
          </div>
        )}
      </div>

      {/* Results count + Bulk Actions */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <p className="text-xs text-muted-foreground">Showing {filtered.length.toLocaleString()} of {candidates.length.toLocaleString()} candidates</p>
        {selectedRows.size > 0 && (
          <div className="flex items-center gap-2 bg-card border border-primary/30 rounded-xl px-3 py-2">
            <span className="text-xs font-medium text-primary">{selectedRows.size} selected</span>
            <div className="w-px h-4 bg-border" />
            <Select onValueChange={v => bulkStatusMutation.mutate({ ids: [...selectedRows], status: v })}>
              <SelectTrigger className="h-7 text-xs w-36 bg-secondary border-border"><SelectValue placeholder="Set status…" /></SelectTrigger>
              <SelectContent>{['Applied','Screened','Interviewed','Offered','Hired','Rejected'].map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
            </Select>
            <Button size="sm" variant="outline" className="h-7 text-xs border-warning/40 text-warning hover:bg-warning/10" onClick={() => bulkFlagMutation.mutate([...selectedRows])}>
              <Flag className="w-3 h-3 mr-1" /> Flag
            </Button>
            <Button size="sm" variant="outline" className="h-7 text-xs border-destructive/40 text-destructive hover:bg-destructive/10" onClick={() => bulkDeleteMutation.mutate([...selectedRows])}>
              <Trash className="w-3 h-3 mr-1" /> Delete
            </Button>
            <button onClick={() => setSelectedRows(new Set())} className="text-muted-foreground hover:text-foreground ml-1"><X className="w-3.5 h-3.5" /></button>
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
                  <button onClick={toggleAll} className="text-muted-foreground hover:text-foreground">
                    {selectedRows.size === filtered.length && filtered.length > 0 ? <CheckSquare className="w-4 h-4 text-primary" /> : <Square className="w-4 h-4" />}
                  </button>
                </th>
                {[
                  { label: 'Candidate', key: 'name', align: 'left' },
                  { label: 'Demographics', key: null, align: 'left' },
                  { label: 'Role / Dept', key: 'role', align: 'left' },
                  { label: 'Scores', key: 'assessment_score', align: 'center' },
                  { label: 'Bias Risk', key: null, align: 'center' },
                  { label: 'Status', key: 'status', align: 'center' },
                  { label: 'Actions', key: null, align: 'center' },
                ].map(({ label, key, align }) => (
                  <th key={label} className={`py-3 px-4 font-medium text-${align}`}>
                    {key ? (
                      <button onClick={() => toggleSort(key)} className="flex items-center gap-1 hover:text-foreground transition-colors group" style={{ justifyContent: align === 'center' ? 'center' : 'flex-start' }}>
                        {label}
                        <span className="text-muted-foreground/40 group-hover:text-muted-foreground">
                          {sort.key === key ? (sort.dir === 'asc' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />) : <ArrowUpDown className="w-3 h-3" />}
                        </span>
                      </button>
                    ) : label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {isLoading ? (
                Array(5).fill(0).map((_, i) => (
                  <tr key={i}><td colSpan={8} className="py-4 px-4"><div className="h-6 bg-secondary rounded animate-pulse" /></td></tr>
                ))
              ) : filtered.length === 0 ? (
                <tr><td colSpan={8} className="py-16 text-center">
                  <Users className="w-10 h-10 text-muted-foreground mx-auto mb-2 opacity-30" />
                  <p className="text-muted-foreground text-sm">No candidates found</p>
                </td></tr>
              ) : filtered.map(c => {
                const risk = getBiasRisk(c);
                return (
                  <tr key={c.id} className={`hover:bg-secondary/20 transition-colors ${selectedRows.has(c.id) ? 'bg-primary/5' : ''}`}>
                    <td className="py-3 px-4">
                      <button onClick={() => toggleRow(c.id)} className="text-muted-foreground hover:text-foreground">
                        {selectedRows.has(c.id) ? <CheckSquare className="w-4 h-4 text-primary" /> : <Square className="w-4 h-4" />}
                      </button>
                    </td>
                    <td className="py-3 px-4 cursor-pointer" onClick={() => setSelected(c)}>
                      <div className="flex items-center gap-2">
                        {c.bias_flag && <Flag className="w-3 h-3 text-destructive flex-shrink-0" />}
                        <div>
                          <p className="font-medium text-foreground">{c.name}</p>
                          {c.email && <p className="text-xs text-muted-foreground">{c.email}</p>}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-xs text-foreground">{c.gender || '—'}</p>
                      <p className="text-xs text-muted-foreground">{c.ethnicity || '—'} · {c.age_group || '—'}</p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-xs text-foreground">{c.role || '—'}</p>
                      <p className="text-xs text-muted-foreground">{c.department || '—'}</p>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <div className="text-xs space-y-0.5">
                        {c.assessment_score && <p><span className="text-muted-foreground">Assess:</span> <span className="font-medium">{c.assessment_score}</span></p>}
                        {c.interview_score && <p><span className="text-muted-foreground">Interview:</span> <span className="font-medium">{c.interview_score}</span></p>}
                        {!c.assessment_score && !c.interview_score && <span className="text-muted-foreground">—</span>}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-center">
                      {risk ? <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${riskColors[risk]}`}>{risk}</span>
                        : <span className="text-muted-foreground text-xs">—</span>}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusColors[c.status] || ''}`}>{c.status}</span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          onClick={() => flagMutation.mutate({ id: c.id, flag: !c.bias_flag, reason: c.bias_flag ? '' : 'Manual flag by HR' })}
                          className={`p-1.5 rounded-lg transition-colors ${c.bias_flag ? 'bg-destructive/10 text-destructive' : 'text-muted-foreground hover:text-destructive hover:bg-destructive/10'}`}
                          title="Toggle bias flag"
                        ><Flag className="w-3.5 h-3.5" /></button>
                        <button onClick={() => setEditCandidate(c)}
                          className="p-1.5 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors" title="Edit">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => setDeleteCandidate(c)}
                          className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors" title="Delete">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detail Dialog */}
      {selected && (
        <Dialog open={!!selected} onOpenChange={() => setSelected(null)}>
          <DialogContent className="bg-card border-border max-w-lg">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                {selected.bias_flag && <Flag className="w-4 h-4 text-destructive" />}
                {selected.name}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div className="grid grid-cols-2 gap-3 text-sm">
                {[['Gender', selected.gender],['Ethnicity', selected.ethnicity],['Age Group', selected.age_group],
                  ['Education', selected.education_level],['Experience', selected.years_experience ? `${selected.years_experience} yrs` : null],
                  ['Source', selected.source],['Department', selected.department],['Job Level', selected.job_level],['Role', selected.role],
                  ['Applied', selected.applied_date ? format(new Date(selected.applied_date), 'MMM d, yyyy') : null],
                ].map(([label, val]) => val ? (
                  <div key={label}><p className="text-xs text-muted-foreground">{label}</p><p className="font-medium">{val}</p></div>
                ) : null)}
              </div>
              <div className="space-y-2 pt-2 border-t border-border">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Scores</p>
                {selected.resume_score && <BiasIndicator variant="bar" value={selected.resume_score} threshold={70} label="Resume Score" />}
                {selected.assessment_score && <BiasIndicator variant="bar" value={selected.assessment_score} threshold={70} label="Assessment Score" />}
                {selected.interview_score && <BiasIndicator variant="bar" value={selected.interview_score} threshold={70} label="Interview Score" />}
              </div>
              {selected.bias_flag && (
                <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-3">
                  <div className="flex items-center gap-2 mb-1"><Flag className="w-3.5 h-3.5 text-destructive" /><span className="text-xs font-semibold text-destructive">Bias Flag Active</span></div>
                  <p className="text-xs text-destructive/80">{selected.bias_flag_reason || 'Flagged for review'}</p>
                </div>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => { setEditCandidate(selected); setSelected(null); }}>Edit</Button>
              <Button variant="ghost" onClick={() => setSelected(null)}>Close</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Edit Dialog */}
      {editCandidate && (
        <CandidateEditDialog candidate={editCandidate} open={!!editCandidate} onClose={() => setEditCandidate(null)}
          onSaved={() => queryClient.invalidateQueries({ queryKey: ['candidates'] })} />
      )}

      {/* Delete Confirm */}
      {deleteCandidate && (
        <Dialog open={!!deleteCandidate} onOpenChange={() => setDeleteCandidate(null)}>
          <DialogContent className="bg-card border-border max-w-sm">
            <DialogHeader><DialogTitle>Delete Candidate</DialogTitle></DialogHeader>
            <p className="text-sm text-muted-foreground py-2">Are you sure you want to delete <span className="text-foreground font-medium">{deleteCandidate.name}</span>? This cannot be undone.</p>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDeleteCandidate(null)}>Cancel</Button>
              <Button variant="destructive" onClick={() => deleteMutation.mutate(deleteCandidate.id)}>Delete</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Create Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="bg-card border-border max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Add New Candidate</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div className="grid grid-cols-2 gap-3">
              {[
                { key: 'name', label: 'Full Name', type: 'text' }, { key: 'email', label: 'Email', type: 'email' },
                { key: 'role', label: 'Role', type: 'text' }, { key: 'years_experience', label: 'Years Exp', type: 'number' },
                { key: 'assessment_score', label: 'Assessment Score', type: 'number' }, { key: 'interview_score', label: 'Interview Score', type: 'number' },
                { key: 'applied_date', label: 'Applied Date', type: 'date' },
              ].map(({ key, label, type }) => (
                <div key={key}>
                  <Label className="text-xs text-muted-foreground">{label}</Label>
                  <Input className="mt-1 bg-secondary border-border h-8 text-sm" type={type} value={form[key]} onChange={e => setForm(p => ({ ...p, [key]: e.target.value }))} />
                </div>
              ))}
            </div>
            {[
              { key: 'gender', label: 'Gender', options: ['Male','Female','Non-binary','Prefer not to say'] },
              { key: 'ethnicity', label: 'Ethnicity', options: ['White','Black/African American','Hispanic/Latino','Asian','Native American','Pacific Islander','Two or more races','Prefer not to say'] },
              { key: 'age_group', label: 'Age Group', options: ['18-25','26-35','36-45','46-55','55+'] },
              { key: 'department', label: 'Department', options: ['Engineering','Marketing','Finance','Operations','HR','Sales','Legal','Product'] },
              { key: 'status', label: 'Status', options: ['Applied','Screened','Interviewed','Offered','Hired','Rejected'] },
              { key: 'source', label: 'Source', options: ['LinkedIn','Job Board','Referral','Company Website','Recruiter','Other'] },
            ].map(({ key, label, options }) => (
              <div key={key}>
                <Label className="text-xs text-muted-foreground">{label}</Label>
                <Select value={form[key]} onValueChange={v => setForm(p => ({ ...p, [key]: v }))}>
                  <SelectTrigger className="mt-1 h-8 text-sm bg-secondary border-border"><SelectValue placeholder={`Select ${label}`} /></SelectTrigger>
                  <SelectContent>{options.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button onClick={() => createMutation.mutate(form)} disabled={!form.name}>Add Candidate</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Import Dialog */}
      <CandidateImport open={importOpen} onClose={() => setImportOpen(false)}
        onImported={() => queryClient.invalidateQueries({ queryKey: ['candidates'] })} />

      {/* Compare Dialog */}
      <CandidateComparison open={compareOpen} onClose={() => setCompareOpen(false)} candidates={candidates} />
    </div>
  );
}