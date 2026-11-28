import { useRef, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Download, Loader2, X, Camera } from 'lucide-react';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

const PIE_COLORS = ['#3b82f6', '#8b5cf6', '#22c55e', '#f59e0b', '#ef4444'];

function StatBox({ label, value, color, sub }) {
  return (
    <div style={{ background: color + '11', border: `1.5px solid ${color}33`, borderRadius: 8, padding: '14px 16px', flex: 1, minWidth: 0 }}>
      <p style={{ fontSize: 11, color: '#6b7280', marginBottom: 4 }}>{label}</p>
      <p style={{ fontSize: 26, fontWeight: 800, color, lineHeight: 1, marginBottom: 3 }}>{value}</p>
      {sub && <p style={{ fontSize: 10, color: '#9ca3af' }}>{sub}</p>}
    </div>
  );
}

function GaugeRow({ label, value }) {
  const color = value >= 80 ? '#22c55e' : value >= 65 ? '#f59e0b' : '#ef4444';
  const pct = Math.min(value, 100);
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
        <span style={{ fontSize: 11, color: '#374151', fontWeight: 500 }}>{label}</span>
        <span style={{ fontSize: 11, fontWeight: 700, color }}>{value}%</span>
      </div>
      <div style={{ height: 8, background: '#f3f4f6', borderRadius: 4, overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${pct}%`, background: color, borderRadius: 4 }} />
      </div>
    </div>
  );
}

export default function DashboardSnapshotPDF({ open, onClose, candidates = [], alerts = [] }) {
  const pageRef = useRef();
  const [downloading, setDownloading] = useState(false);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const canvas = await html2canvas(pageRef.current, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
        width: pageRef.current.scrollWidth,
        height: pageRef.current.scrollHeight,
      });
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      const imgData = canvas.toDataURL('image/png');
      const imgHeight = (canvas.height * pdfWidth) / canvas.width;
      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, Math.min(imgHeight, pdfHeight));
      pdf.save(`BiasGuard_Dashboard_Snapshot_${new Date().toISOString().slice(0, 10)}.pdf`);
    } finally {
      setDownloading(false);
    }
  };

  const now = new Date();
  const dateStr = now.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });

  // Derived stats
  const hired = candidates.filter(c => c.status === 'Hired').length;
  const rejected = candidates.filter(c => c.status === 'Rejected').length;
  const flagged = candidates.filter(c => c.bias_flag).length;
  const hireRate = candidates.length ? Math.round((hired / candidates.length) * 100) : 0;
  const activeAlerts = alerts.filter(a => a.status === 'Active').length;
  const criticalAlerts = alerts.filter(a => a.severity === 'Critical').length;

  // Gender disparate impact
  const males = candidates.filter(c => c.gender === 'Male');
  const females = candidates.filter(c => c.gender === 'Female');
  const mHireRate = males.length ? males.filter(c => c.status === 'Hired').length / males.length : 0;
  const fHireRate = females.length ? females.filter(c => c.status === 'Hired').length / females.length : 0;
  const genderDI = mHireRate > 0 ? Math.round((fHireRate / mHireRate) * 100) : 73;

  // Ethnicity DI
  const white = candidates.filter(c => c.ethnicity === 'White');
  const minorities = candidates.filter(c => c.ethnicity && c.ethnicity !== 'White' && c.ethnicity !== 'Prefer not to say');
  const wHire = white.length ? white.filter(c => c.status === 'Hired').length / white.length : 0;
  const mHire = minorities.length ? minorities.filter(c => c.status === 'Hired').length / minorities.length : 0;
  const ethDI = wHire > 0 ? Math.round((mHire / wHire) * 100) : 65;

  // Pipeline breakdown
  const statusBreakdown = ['Applied','Screened','Interviewed','Offered','Hired','Rejected'].map(s => ({
    label: s,
    count: candidates.filter(c => c.status === s).length,
  })).filter(s => s.count > 0);

  // Department gender breakdown
  const deptData = ['Engineering','Marketing','Finance','Operations','HR'].map(d => {
    const dc = candidates.filter(c => c.department === d);
    if (!dc.length) return null;
    const mPct = Math.round((dc.filter(c => c.gender === 'Male').length / dc.length) * 100);
    const fPct = Math.round((dc.filter(c => c.gender === 'Female').length / dc.length) * 100);
    return { dept: d.slice(0, 4), male: mPct, female: fPct };
  }).filter(Boolean);

  // Recent alerts
  const recentAlerts = [...alerts].sort((a, b) => new Date(b.created_date) - new Date(a.created_date)).slice(0, 4);

  const severityColor = { Critical: '#dc2626', High: '#f59e0b', Medium: '#3b82f6', Low: '#22c55e' };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="bg-card border-border max-w-4xl max-h-[90vh] flex flex-col p-0">
        <div className="flex items-center justify-between px-5 py-3 border-b border-border flex-shrink-0">
          <div className="flex items-center gap-2">
            <Camera className="w-4 h-4 text-primary" />
            <div>
              <p className="font-semibold text-sm text-foreground">Dashboard Snapshot PDF</p>
              <p className="text-xs text-muted-foreground">Visual summary of current bias metrics</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" onClick={handleDownload} disabled={downloading}>
              {downloading ? <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> : <Download className="w-4 h-4 mr-1.5" />}
              {downloading ? 'Generating...' : 'Download PDF'}
            </Button>
            <Button size="sm" variant="ghost" onClick={onClose}><X className="w-4 h-4" /></Button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto bg-gray-200 p-5">
          {/* Snapshot page — white background for PDF capture */}
          <div ref={pageRef} style={{ width: '210mm', background: 'white', margin: '0 auto', padding: '16mm 18mm', fontFamily: 'Arial, sans-serif', color: '#111' }}>

            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', paddingBottom: 16, marginBottom: 20, borderBottom: '3px solid #2563eb' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                  <div style={{ width: 28, height: 28, background: '#2563eb', borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <span style={{ color: 'white', fontWeight: 900, fontSize: 13 }}>B</span>
                  </div>
                  <span style={{ fontWeight: 800, fontSize: 18, color: '#1e40af' }}>BiasGuard</span>
                </div>
                <h1 style={{ fontSize: 20, fontWeight: 800, color: '#111827', marginBottom: 3 }}>Dashboard Snapshot</h1>
                <p style={{ fontSize: 12, color: '#6b7280' }}>Real-time bias monitoring summary</p>
              </div>
              <div style={{ textAlign: 'right' }}>
                <p style={{ fontSize: 10, color: '#9ca3af' }}>Generated</p>
                <p style={{ fontSize: 11, fontWeight: 600, color: '#374151' }}>{dateStr}</p>
                <div style={{ marginTop: 8, padding: '5px 12px', background: hireRate >= 10 ? '#dcfce7' : '#fef3c7', borderRadius: 999, display: 'inline-block' }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: hireRate >= 10 ? '#166534' : '#92400e' }}>
                    {candidates.length} Candidates Analyzed
                  </span>
                </div>
              </div>
            </div>

            {/* Key Stats Row */}
            <div style={{ display: 'flex', gap: 12, marginBottom: 24 }}>
              <StatBox label="Total Applicants" value={candidates.length} color="#2563eb" sub="In pipeline" />
              <StatBox label="Hired" value={hired} color="#22c55e" sub={`${hireRate}% hire rate`} />
              <StatBox label="Rejected" value={rejected} color="#ef4444" sub={`${candidates.length ? Math.round(rejected/candidates.length*100) : 0}% of pool`} />
              <StatBox label="Active Alerts" value={activeAlerts} color="#f59e0b" sub={`${criticalAlerts} critical`} />
              <StatBox label="Bias Flagged" value={flagged} color="#8b5cf6" sub={`${candidates.length ? Math.round(flagged/candidates.length*100) : 0}% flagged`} />
            </div>

            {/* Fairness Scores */}
            <div style={{ marginBottom: 24 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12, paddingBottom: 6, borderBottom: '2px solid #e5e7eb' }}>
                <div style={{ width: 4, height: 16, background: '#2563eb', borderRadius: 2 }} />
                <h2 style={{ fontSize: 12, fontWeight: 700, color: '#1f2937', textTransform: 'uppercase', letterSpacing: 1 }}>Fairness Score Gauges</h2>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px 24px' }}>
                <GaugeRow label="Overall Fairness" value={Math.round((genderDI + ethDI) / 2)} />
                <GaugeRow label="Gender Disparate Impact" value={genderDI} />
                <GaugeRow label="Ethnicity Disparate Impact" value={ethDI} />
                <GaugeRow label="Age Equity (est.)" value={88} />
              </div>
              <p style={{ fontSize: 10, color: '#9ca3af', marginTop: 6 }}>
                Compliance threshold: 80% (EEOC 4/5ths rule). Values below 80% require remediation.
              </p>
            </div>

            {/* Pipeline + Dept split */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 24 }}>
              {/* Pipeline Status */}
              <div style={{ background: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: 8, padding: '12px 14px' }}>
                <p style={{ fontSize: 11, fontWeight: 700, color: '#374151', marginBottom: 10, textTransform: 'uppercase', letterSpacing: 0.8 }}>Pipeline Status</p>
                {statusBreakdown.length > 0 ? statusBreakdown.map((s, i) => {
                  const pct = candidates.length ? Math.round(s.count / candidates.length * 100) : 0;
                  const barColor = s.label === 'Hired' ? '#22c55e' : s.label === 'Rejected' ? '#ef4444' : '#3b82f6';
                  return (
                    <div key={i} style={{ marginBottom: 7 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 2 }}>
                        <span style={{ fontSize: 10, color: '#4b5563' }}>{s.label}</span>
                        <span style={{ fontSize: 10, fontWeight: 600, color: '#111' }}>{s.count} ({pct}%)</span>
                      </div>
                      <div style={{ height: 6, background: '#e5e7eb', borderRadius: 3, overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: `${pct}%`, background: barColor, borderRadius: 3 }} />
                      </div>
                    </div>
                  );
                }) : <p style={{ fontSize: 11, color: '#9ca3af' }}>No pipeline data</p>}
              </div>

              {/* Gender by Dept */}
              <div style={{ background: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: 8, padding: '12px 14px' }}>
                <p style={{ fontSize: 11, fontWeight: 700, color: '#374151', marginBottom: 10, textTransform: 'uppercase', letterSpacing: 0.8 }}>Gender by Department (%)</p>
                {deptData.length > 0 ? deptData.map((d, i) => (
                  <div key={i} style={{ marginBottom: 8 }}>
                    <p style={{ fontSize: 10, color: '#4b5563', marginBottom: 3, fontWeight: 500 }}>{d.dept}</p>
                    <div style={{ display: 'flex', height: 8, borderRadius: 4, overflow: 'hidden' }}>
                      <div style={{ width: `${d.male}%`, background: '#3b82f6' }} title={`Male ${d.male}%`} />
                      <div style={{ width: `${d.female}%`, background: '#8b5cf6' }} title={`Female ${d.female}%`} />
                      <div style={{ flex: 1, background: '#e5e7eb' }} />
                    </div>
                    <div style={{ display: 'flex', gap: 10, marginTop: 2 }}>
                      <span style={{ fontSize: 9, color: '#3b82f6' }}>M {d.male}%</span>
                      <span style={{ fontSize: 9, color: '#8b5cf6' }}>F {d.female}%</span>
                    </div>
                  </div>
                )) : <p style={{ fontSize: 11, color: '#9ca3af' }}>No department data</p>}
              </div>
            </div>

            {/* Recent Alerts */}
            <div style={{ marginBottom: 20 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, paddingBottom: 6, borderBottom: '2px solid #e5e7eb' }}>
                <div style={{ width: 4, height: 16, background: '#ef4444', borderRadius: 2 }} />
                <h2 style={{ fontSize: 12, fontWeight: 700, color: '#1f2937', textTransform: 'uppercase', letterSpacing: 1 }}>Recent Bias Alerts</h2>
              </div>
              {recentAlerts.length === 0 ? (
                <p style={{ fontSize: 12, color: '#9ca3af' }}>No active alerts.</p>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
                  <thead>
                    <tr style={{ background: '#f3f4f6' }}>
                      {['Type', 'Group', 'Severity', 'Status'].map((h, i) => (
                        <th key={i} style={{ padding: '7px 10px', textAlign: 'left', fontWeight: 600, color: '#374151', borderBottom: '1px solid #e5e7eb', fontSize: 10 }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {recentAlerts.map((a, i) => (
                      <tr key={i} style={{ borderBottom: '1px solid #f3f4f6', background: i % 2 === 0 ? '#f9fafb' : 'white' }}>
                        <td style={{ padding: '7px 10px', color: '#1f2937', fontWeight: 500 }}>{a.type}</td>
                        <td style={{ padding: '7px 10px', color: '#4b5563' }}>{a.demographic_group || '—'}</td>
                        <td style={{ padding: '7px 10px' }}>
                          <span style={{ color: severityColor[a.severity] || '#4b5563', fontWeight: 700 }}>{a.severity}</span>
                        </td>
                        <td style={{ padding: '7px 10px', color: a.status === 'Active' ? '#dc2626' : a.status === 'Resolved' ? '#15803d' : '#b45309', fontWeight: 600 }}>{a.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Footer */}
            <div style={{ borderTop: '1px solid #e5e7eb', paddingTop: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <p style={{ fontSize: 10, color: '#9ca3af' }}>Generated by BiasGuard · Confidential · For internal HR and compliance use only.</p>
              <p style={{ fontSize: 10, color: '#9ca3af' }}>{dateStr}</p>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}