import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { db } from '@/api/supabaseData';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sliders, Bell, Shield, Plus, Trash2, Save } from 'lucide-react';
import { toast } from 'sonner';

const defaultThresholds = [
  { metric_name: 'Disparate Impact Ratio', threshold_value: 80, comparison: 'below', severity: 'High', enabled: true, description: 'Trigger when disparate impact falls below 80% (4/5 rule)' },
  { metric_name: 'Selection Rate Gap', threshold_value: 15, comparison: 'above', severity: 'Medium', enabled: true, description: 'Trigger when selection rate gap exceeds 15 percentage points' },
  { metric_name: 'Score Gap (Std Dev)', threshold_value: 0.5, comparison: 'above', severity: 'High', enabled: true, description: 'Trigger when score gap exceeds 0.5 standard deviations' },
];

export default function Settings() {
  const queryClient = useQueryClient();
  const [notifications, setNotifications] = useState({ emailAlerts: true, dashboardAlerts: true, weeklyReport: false, criticalOnly: false });
  const [newThreshold, setNewThreshold] = useState({ metric_name: '', threshold_value: '', comparison: 'below', severity: 'Medium', enabled: true, description: '' });
  const [showAddForm, setShowAddForm] = useState(false);

  const { data: thresholds = [] } = useQuery({
    queryKey: ['thresholds-settings'],
    queryFn: () => db.entities.AlertThreshold.list(),
  });

  const createThresholdMutation = useMutation({
    mutationFn: (data) => db.entities.AlertThreshold.create(data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['thresholds-settings'] }); setShowAddForm(false); setNewThreshold({ metric_name: '', threshold_value: '', comparison: 'below', severity: 'Medium', enabled: true, description: '' }); toast.success('Threshold saved'); },
  });

  const deleteThresholdMutation = useMutation({
    mutationFn: (id) => db.entities.AlertThreshold.delete(id),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['thresholds-settings'] }); toast.success('Threshold deleted'); },
  });

  const toggleThresholdMutation = useMutation({
    mutationFn: ({ id, enabled }) => db.entities.AlertThreshold.update(id, { enabled }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['thresholds-settings'] }),
  });

  const displayThresholds = thresholds.length > 0 ? thresholds : defaultThresholds;

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold font-dm text-foreground">Settings</h1>
        <p className="text-muted-foreground text-sm mt-1">Configure bias detection thresholds and notification preferences</p>
      </div>

      {/* Threshold Settings */}
      <div className="bg-card border border-border rounded-xl p-6">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-primary" />
            <h2 className="text-sm font-semibold text-foreground">Alert Thresholds</h2>
          </div>
          <Button size="sm" variant="outline" onClick={() => setShowAddForm(!showAddForm)} className="flex items-center gap-1.5 text-xs">
            <Plus className="w-3.5 h-3.5" /> Add Threshold
          </Button>
        </div>

        <div className="space-y-3">
          {displayThresholds.map((threshold, i) => (
            <div key={threshold.id || i} className="flex items-start justify-between gap-4 p-4 bg-secondary rounded-xl">
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium text-foreground">{threshold.metric_name}</p>
                  <span className={`text-xs px-1.5 py-0.5 rounded-full ${
                    threshold.severity === 'Critical' ? 'bg-destructive/10 text-destructive' :
                    threshold.severity === 'High' ? 'bg-warning/10 text-warning' :
                    'bg-info/10 text-info'
                  }`}>{threshold.severity}</span>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">{threshold.description}</p>
                <p className="text-xs text-foreground mt-1">
                  Alert when <span className="text-primary font-medium">{threshold.comparison}</span> {' '}
                  <span className="text-primary font-medium">{threshold.threshold_value}</span>
                  {threshold.metric_name.includes('Ratio') ? '%' : ''}
                </p>
              </div>
              <div className="flex items-center gap-3 flex-shrink-0">
                <Switch
                  checked={threshold.enabled !== false}
                  onCheckedChange={checked => threshold.id && toggleThresholdMutation.mutate({ id: threshold.id, enabled: checked })}
                />
                {threshold.id && (
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-destructive" onClick={() => deleteThresholdMutation.mutate(threshold.id)}>
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Add Threshold Form */}
        {showAddForm && (
          <div className="mt-4 p-4 bg-secondary/50 border border-border rounded-xl space-y-3">
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">New Threshold</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-muted-foreground">Metric Name</Label>
                <Input className="mt-1 bg-secondary border-border h-8 text-sm" placeholder="e.g., Disparate Impact" value={newThreshold.metric_name} onChange={e => setNewThreshold(p => ({...p, metric_name: e.target.value}))} />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Threshold Value</Label>
                <Input className="mt-1 bg-secondary border-border h-8 text-sm" type="number" placeholder="e.g., 80" value={newThreshold.threshold_value} onChange={e => setNewThreshold(p => ({...p, threshold_value: parseFloat(e.target.value)}))} />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Comparison</Label>
                <Select value={newThreshold.comparison} onValueChange={v => setNewThreshold(p => ({...p, comparison: v}))}>
                  <SelectTrigger className="mt-1 h-8 text-sm bg-secondary border-border"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="below">Below</SelectItem><SelectItem value="above">Above</SelectItem></SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Severity</Label>
                <Select value={newThreshold.severity} onValueChange={v => setNewThreshold(p => ({...p, severity: v}))}>
                  <SelectTrigger className="mt-1 h-8 text-sm bg-secondary border-border"><SelectValue /></SelectTrigger>
                  <SelectContent>{['Low','Medium','High','Critical'].map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Description</Label>
              <Input className="mt-1 bg-secondary border-border h-8 text-sm" placeholder="Describe when this alert should trigger..." value={newThreshold.description} onChange={e => setNewThreshold(p => ({...p, description: e.target.value}))} />
            </div>
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="outline" onClick={() => setShowAddForm(false)} className="text-xs h-7">Cancel</Button>
              <Button size="sm" onClick={() => createThresholdMutation.mutate(newThreshold)} disabled={!newThreshold.metric_name} className="text-xs h-7 flex items-center gap-1">
                <Save className="w-3 h-3" /> Save
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Notification Settings */}
      <div className="bg-card border border-border rounded-xl p-6">
        <div className="flex items-center gap-2 mb-5">
          <Bell className="w-4 h-4 text-primary" />
          <h2 className="text-sm font-semibold text-foreground">Notification Preferences</h2>
        </div>
        <div className="space-y-4">
          {[
            { key: 'emailAlerts', label: 'Email Alerts', description: 'Receive email notifications when bias is detected' },
            { key: 'dashboardAlerts', label: 'Dashboard Alerts', description: 'Show alert badges and notifications in the dashboard' },
            { key: 'weeklyReport', label: 'Weekly Summary Report', description: 'Receive a weekly bias summary report via email' },
            { key: 'criticalOnly', label: 'Critical Alerts Only', description: 'Only notify for High and Critical severity alerts' },
          ].map(({ key, label, description }) => (
            <div key={key} className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-foreground">{label}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{description}</p>
              </div>
              <Switch checked={notifications[key]} onCheckedChange={val => { setNotifications(p => ({...p, [key]: val})); toast.success('Preference updated'); }} />
            </div>
          ))}
        </div>
      </div>

      {/* Compliance */}
      <div className="bg-card border border-border rounded-xl p-6">
        <div className="flex items-center gap-2 mb-4">
          <Shield className="w-4 h-4 text-primary" />
          <h2 className="text-sm font-semibold text-foreground">Compliance Standards</h2>
        </div>
        <div className="space-y-3">
          {[
            { name: 'EEOC 4/5ths Rule', status: 'Active', desc: 'Adverse impact analysis using the four-fifths rule' },
            { name: 'NYC Local Law 144', status: 'Active', desc: 'Annual bias audit for automated employment tools' },
            { name: 'EU AI Act (Hiring)', status: 'Monitoring', desc: 'Compliance monitoring for EU AI hiring regulations' },
          ].map(({ name, status, desc }) => (
            <div key={name} className="flex items-center justify-between p-3 bg-secondary rounded-lg">
              <div>
                <p className="text-sm font-medium text-foreground">{name}</p>
                <p className="text-xs text-muted-foreground">{desc}</p>
              </div>
              <span className={`text-xs px-2 py-0.5 rounded-full ${status === 'Active' ? 'bg-success/10 text-success' : 'bg-warning/10 text-warning'}`}>{status}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}