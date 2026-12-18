import type { SkillAnalysis } from '../../types/skill';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import Card from '../ui/Card';
import EmptyState from '../ui/EmptyState';
import { Icon } from '../ui/Icons';
import ConfidenceBadge from './ConfidenceBadge';

interface SkillAnalysisCardProps {
  analysis: SkillAnalysis | null;
  analyzing: boolean;
  stale: boolean;
  saving: boolean;
  onWhy: () => void;
  onSave: () => void;
}

function Skeleton() {
  return (
    <div role="status" aria-busy="true" className="space-y-4">
      <p className="text-sm font-bold text-slate-900">Agen sedang membaca profilmu…</p>
      {[70, 90, 55, 80].map((w) => (
        <div key={w} className="space-y-2">
          <div className="h-3 w-24 animate-pulse rounded bg-slate-200" />
          <div className="h-4 animate-pulse rounded bg-slate-200" style={{ width: `${w}%` }} />
        </div>
      ))}
    </div>
  );
}

function Row({ label, children }: { label: string; children: string }) {
  return (
    <div className="border-b border-slate-300 py-3 first:pt-0">
      <dt className="text-xs font-bold text-slate-950">{label}</dt>
      <dd className="mt-0.5 text-sm text-slate-800">{children}</dd>
    </div>
  );
}

export default function SkillAnalysisCard({ analysis, analyzing, stale, saving, onWhy, onSave }: SkillAnalysisCardProps) {
  return (
    <Card
      title="Analisis Skill"
      tone="yellow"
      index={1}
      badge={analysis && !analyzing ? <Badge>v{analysis.version} · {analysis.saved ? 'Tersimpan' : 'Draf'}</Badge> : undefined}
    >
      {analyzing ? (
        <Skeleton />
      ) : !analysis ? (
        <EmptyState
          icon={<Icon name="sparkle" className="h-6 w-6 text-slate-950" />}
          title="Belum ada analisis"
          description="Lengkapi profil di samping, lalu klik “Analisis Skill” agar agen membaca kekuatanmu."
        />
      ) : (
        <>
          {stale && (
            <p role="status" className="mb-4 rounded-lg border-2 border-slate-900 bg-[#FFF7CC] px-3 py-2 text-xs font-bold text-slate-900">
              Profil berubah sejak analisis ini. Jalankan Analisis Skill lagi agar hasilnya sesuai.
            </p>
          )}

          <dl>
            <Row label="Kekuatan Utama">{analysis.strength}</Row>
            <Row label="Irisan Skill">{analysis.overlap}</Row>
            <Row label="Area Pengembangan">{analysis.growth}</Row>
          </dl>

          <div className="mt-4">
            <ConfidenceBadge confidence={analysis.confidence} />
          </div>

          <div className="mt-3 rounded-lg border-2 border-slate-900 bg-[#FAF6EE] p-3">
            <p className="text-xs font-bold text-slate-950">Alasan</p>
            <p className="mt-0.5 text-xs text-slate-800">{analysis.reason}</p>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 border-t-2 border-slate-900 pt-4">
            <Button onClick={onWhy}>Kenapa?</Button>
            <Button variant="info" onClick={onSave} loading={saving} disabled={analysis.saved}>
              {analysis.saved ? 'Tersimpan ✓' : 'Simpan Analisis'}
            </Button>
          </div>
          {analysis.saved && !stale && (
            <Button variant="info" to="/opportunities" className="mt-3 w-full">
              Lanjut ke Peluang →
            </Button>
          )}
        </>
      )}
    </Card>
  );
}