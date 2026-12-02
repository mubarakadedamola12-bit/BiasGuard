import { useState, useEffect } from 'react';
import { db } from '@/api/supabaseData';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { User, Save, Loader2, Shield, Bell } from 'lucide-react';
import { toast } from 'sonner';

export default function AccountSettings() {
  const [user, setUser] = useState(null);
  const [form, setForm] = useState({ full_name: '', role: '', department: '', job_title: '', phone: '' });
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let active = true;
    db.auth.me().then(u => {
      if (!active) return;
      setUser(u);
      setForm({ full_name: u.full_name || '', role: u.role || '', department: u.department || '', job_title: u.job_title || '', phone: u.phone || '' });
    }).catch(error => {
      if (active) setLoadError(error.message || 'Could not load your profile.');
    });
    return () => { active = false; };
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      const updated = await db.auth.updateMe({ department: form.department, job_title: form.job_title, phone: form.phone });
      setUser(previous => ({ ...previous, ...updated }));
      toast.success('Account updated successfully');
    } catch (error) {
      toast.error(error.message || 'Could not save your profile.');
    } finally {
      setSaving(false);
    }
  };

  if (!user && loadError) return (
    <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
      {loadError}
    </div>
  );

  if (!user) return (
    <div className="flex items-center justify-center h-64">
      <Loader2 className="w-6 h-6 text-muted-foreground animate-spin" />
    </div>
  );

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold font-dm">Account Settings</h1>
        <p className="text-muted-foreground text-sm mt-1">Manage your profile and preferences</p>
      </div>

      {/* Profile Card */}
      <div className="bg-card border border-border rounded-xl p-6 space-y-5">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 bg-primary/20 rounded-2xl flex items-center justify-center">
            <User className="w-8 h-8 text-primary" />
          </div>
          <div>
            <p className="font-semibold text-lg">{user.full_name}</p>
            <p className="text-sm text-muted-foreground">{user.email}</p>
            <span className="text-xs px-2 py-0.5 bg-primary/10 text-primary rounded-full mt-1 inline-block">{user.role}</span>
          </div>
        </div>

        <div className="border-t border-border pt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Label className="text-xs text-muted-foreground">Full Name</Label>
            <Input className="mt-1 bg-secondary border-border" value={form.full_name} disabled
              placeholder="Managed by your login provider" />
            <p className="text-xs text-muted-foreground/60 mt-1">Name is set by your authentication provider</p>
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Email</Label>
            <Input className="mt-1 bg-secondary border-border" value={user.email} disabled />
            <p className="text-xs text-muted-foreground/60 mt-1">Email cannot be changed</p>
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Job Title</Label>
            <Input className="mt-1 bg-secondary border-border" value={form.job_title}
              onChange={e => setForm(p => ({ ...p, job_title: e.target.value }))} placeholder="e.g. HR Manager" />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Phone</Label>
            <Input className="mt-1 bg-secondary border-border" value={form.phone}
              onChange={e => setForm(p => ({ ...p, phone: e.target.value }))} placeholder="+1 (555) 000-0000" />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Department</Label>
            <Select value={form.department} onValueChange={v => setForm(p => ({ ...p, department: v }))}>
              <SelectTrigger className="mt-1 bg-secondary border-border"><SelectValue placeholder="Select department" /></SelectTrigger>
              <SelectContent>
                {['Engineering','Marketing','Finance','Operations','HR','Sales','Legal','Product'].map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex justify-end pt-2 border-t border-border">
          <Button onClick={handleSave} disabled={saving} className="flex items-center gap-2">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {saving ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>
      </div>

      {/* Security Info */}
      <div className="bg-card border border-border rounded-xl p-5">
        <div className="flex items-center gap-2 mb-3">
          <Shield className="w-4 h-4 text-primary" />
          <h3 className="text-sm font-semibold">Security & Access</h3>
        </div>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between items-center py-2 border-b border-border/50">
            <span className="text-muted-foreground">Role</span>
            <span className="font-medium capitalize">{user.role}</span>
          </div>
          <div className="flex justify-between items-center py-2 border-b border-border/50">
            <span className="text-muted-foreground">Account created</span>
            <span className="font-medium">{new Date(user.created_date).toLocaleDateString()}</span>
          </div>
          <div className="flex justify-between items-center py-2">
            <span className="text-muted-foreground">Authentication</span>
            <span className="font-medium text-success">Active</span>
          </div>
        </div>
      </div>
    </div>
  );
}