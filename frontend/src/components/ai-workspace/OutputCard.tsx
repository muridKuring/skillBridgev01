import Button from '../ui/Button';
import Card from '../ui/Card';
import EmptyState from '../ui/EmptyState';

interface OutputCardProps {
  report: { title: string; summary: string } | null;
}

function DocIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden="true">
      <rect x="5" y="3" width="14" height="18" rx="2.5" stroke="#0f172a" strokeWidth="2" />
      <path d="M8.5 9h7M8.5 13h7M8.5 17h4" stroke="#0f172a" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export default function OutputCard({ report }: OutputCardProps) {
  return (
    <Card title="Output" eyebrow="03" eyebrowInline index={4}>
      {report ? (
        <>
          <div className="rounded-xl border-2 border-slate-900 bg-[#FAF6EE] p-3.5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg border-2 border-slate-900 bg-[#FFD600]">
                <DocIcon />
              </span>
              <span className="font-mono text-[10px] tracking-widest text-slate-900">REPORT / 01</span>
            </div>
            <h3 className="mt-2.5 text-base font-extrabold text-slate-950">{report.title}</h3>
            <p className="mt-1 text-sm text-slate-700">{report.summary}</p>
          </div>
          <Button variant="info" to="/skill-profile" className="mt-4 w-full">
            View Output →
          </Button>
        </>
      ) : (
        <EmptyState
          title="Belum ada output"
          description="Jalankan Analisis Skill dulu, lalu laporannya muncul di sini."
          action={
            <Button variant="primary" to="/skill-profile" size="sm">
              Buka Skill Profile →
            </Button>
          }
        />
      )}
    </Card>
  );
}