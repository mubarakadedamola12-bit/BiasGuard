import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { db } from '@/api/supabaseData';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';

const SELECTS = [
  { key: 'gender', label: 'Gender', options: ['Male','Female','Non-binary','Prefer not to say'] },
  { key: 'ethnicity', label: 'Ethnicity', options: ['White','Black/African American','Hispanic/Latino','Asian','Native American','Pacific Islander','Two or more races','Prefer not to say'] },
  { key: 'age_group', label: 'Age Group', options: ['18-25','26-35','36-45','46-55','55+'] },
  { key: 'department', label: 'Department', options: ['Engineering','Marketing','Finance','Operations','HR','Sales','Legal','Product'] },
  { key: 'job_level', label: 'Job Level', options: ['Entry','Mid','Senior','Lead','Manager','Director','VP'] },
  { key: 'education_level', label: 'Education', options: ["High School","Associate","Bachelor's","Master's","PhD","Other"] },
  { key: 'status', label: 'Status', options: ['Applied','Screened','Interviewed','Offered','Hired','Rejected'] },
  { key: 'source', label: 'Source', options: ['LinkedIn','Job Board','Referral','Company Website','Recruiter','Other'] },
];

const TEXT_FIELDS = [
  { key: 'name', label: 'Full Name', type: 'text' },
  { key: 'email', label: 'Email', type: 'email' },
  { key: 'phone', label: 'Phone', type: 'text' },
  { key: 'role', label: 'Role', type: 'text' },
  { key: 'recruiter_name', label: 'Recruiter', type: 'text' },
  { key: 'years_experience', label: 'Years Experience', type: 'number' },
  { key: 'resume_score', label: 'Resume Score', type: 'number' },
  { key: 'assessment_score', label: 'Assessment Score', type: 'number' },
  { key: 'interview_score', label: 'Interview Score', type: 'number' },
  { key: 'final_score', label: 'Final Score', type: 'number' },
  { key: 'applied_date', label: 'Applied Date', type: 'date' },
  { key: 'decision_date', label: 'Decision Date', type: 'date' },
];

export default function CandidateEditDialog({ candidate, open, onClose, onSaved }) {
  const [form, setForm] = useState({ ...candidate });
  const [saving, setSaving] = useState(false);

  const set = (key, val) => setForm(p => ({ ...p, [key]: val }));

  const handleSave = async () => {
    setSaving(true);
    try {
      const numericFields = ['years_experience', 'resume_score', 'assessment_score', 'interview_score', 'final_score'];
      const payload = { ...form };
      numericFields.forEach(key => {
        payload[key] = payload[key] === '' || payload[key] == null ? null : Number(payload[key]);
      });
      await db.entities.Candidate.update(candidate.id, payload);
      toast.success('Candidate updated');
      onSaved();
      onClose();
    } catch (error) {
      toast.error(error.message || 'Could not update candidate.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="bg-card border-border max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Candidate — {candidate.name}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="grid grid-cols-2 gap-3">
            {TEXT_FIELDS.map(({ key, label, type }) => (
              <div key={key}>
                <Label className="text-xs text-muted-foreground">{label}</Label>
                <Input className="mt-1 h-8 text-sm bg-secondary border-border" type={type}
                  value={form[key] || ''} onChange={e => set(key, e.target.value)} />
              </div>
            ))}
          </div>
          {SELECTS.map(({ key, label, options }) => (
            <div key={key}>
              <Label className="text-xs text-muted-foreground">{label}</Label>
              <Select value={form[key] || ''} onValueChange={v => set(key, v)}>
                <SelectTrigger className="mt-1 h-8 text-sm bg-secondary border-border"><SelectValue placeholder={`Select ${label}`} /></SelectTrigger>
                <SelectContent>{options.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          ))}
          <div>
            <Label className="text-xs text-muted-foreground">Notes</Label>
            <textarea className="mt-1 w-full text-sm bg-secondary border border-border rounded-md p-2 text-foreground resize-none h-20"
              value={form.notes || ''} onChange={e => set('notes', e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? <><Loader2 className="w-4 h-4 animate-spin mr-2" />Saving...</> : 'Save Changes'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}