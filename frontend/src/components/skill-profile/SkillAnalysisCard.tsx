import type { SkillAnalysis } from '../../types/skill';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import Card from '../ui/Card';
import EmptyState from '../ui/EmptyState';
import { Icon } from '../ui/Icons';
import ConfidenceBadge from './ConfidenceBadge';

interface SkillAnalysisCardProps {
  analysis: SkillAnalysis | null;
  opportunitiesCount: number;
  analyzing: boolean;
  progressText: string;
  stale: boolean;
  onWhy: () => void;
}

function formatDateId(iso?: string): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function AnalyzingState({ progressText }: { progressText: string }) {
  return (
    <div role="status" aria-busy="true" className="space-y-4">
      <div className="rounded-lg border-2 border-slate-900 bg-white p-3">
        <p className="text-sm font-extrabold text-slate-950">
          {progressText || 'Agen sedang membaca profil Anda…'}
        </p>
        <p className="mt-1 text-xs text-slate-700">
          Proses ini memanggil AI dan riset pasar langsung (biasanya 15–60 detik). Mohon jangan menutup halaman ini.
        </p>
      </div>
      {[75, 92, 60, 82].map((w) => (
        <div key={w} className="space-y-2">
          <div className="h-3 w-28 animate-pulse rounded bg-slate-900/15" />
          <div
            className="h-4 animate-pulse rounded bg-slate-900/15"
            style={{ width: `${w}%` }}
          />
        </div>
      ))}
    </div>
  );
}

function ListRow({ label, items }: { label: string; items: string[] }) {
  return (
    <div className="border-b border-slate-300 py-3 first:pt-0">
      <dt className="text-xs font-extrabold text-slate-950">{label}</dt>
      <dd className="mt-1 text-sm text-slate-800">
        {items.length <= 1 ? (
          <p>{items[0] || 'Belum ada data.'}</p>
        ) : (
          <ul className="list-disc space-y-1 pl-4">
            {items.map((item, i) => (
              <li key={`${label}-${i}`}>{item}</li>
            ))}
          </ul>
        )}
      </dd>
    </div>
  );
}

export default function SkillAnalysisCard({
  analysis,
  opportunitiesCount,
  analyzing,
  progressText,
  stale,
  onWhy,
}: SkillAnalysisCardProps) {
  const savedTime = formatDateId(analysis?.createdAt);

  return (
    <Card
      title="Analisis Skill"
      tone="yellow"
      index={1}
      badge={
        analysis && !analyzing ? (
          <Badge>Tersimpan</Badge>
        ) : undefined
      }
    >
      {analyzing ? (
        <AnalyzingState progressText={progressText} />
      ) : !analysis ? (
        <EmptyState
          icon={<Icon name="sparkle" className="h-6 w-6 text-slate-950" />}
          title="Belum ada analisis"
          description="Lengkapi profil di samping, lalu klik “Analisis Skill →” agar agen membaca kekuatan Anda dan meriset peluang pasar."
        />
      ) : (
        <>
          {stale && (
            <p
              role="status"
              className="mb-4 rounded-lg border-2 border-slate-900 bg-[#FFF7CC] px-3 py-2 text-xs font-bold text-slate-900"
            >
              Profil berubah sejak analisis ini dibuat. Jalankan Analisis Skill lagi agar hasil dan peluang tetap selaras.
            </p>
          )}

          {savedTime && (
            <p className="mb-3 text-[11px] font-bold text-slate-700">
              Diperbarui: {savedTime}
            </p>
          )}

          <dl>
            <ListRow label="Kekuatan Utama" items={analysis.strengths} />
            <ListRow label="Irisan Skill" items={analysis.overlaps} />
            <ListRow label="Area Pengembangan" items={analysis.growthAreas} />
          </dl>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <ConfidenceBadge confidence={analysis.confidence} />
            {opportunitiesCount > 0 && (
              <Badge tone="blue">{opportunitiesCount} Peluang Siap</Badge>
            )}
          </div>

          <div className="mt-3 rounded-lg border-2 border-slate-900 bg-[#FAF6EE] p-3">
            <p className="text-xs font-extrabold text-slate-950">Alasan</p>
            <p className="mt-0.5 text-xs text-slate-800">{analysis.reason}</p>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-2.5 border-t-2 border-slate-900 pt-4 sm:grid-cols-2">
            <Button type="button" onClick={onWhy}>
              Kenapa?
            </Button>
            <Button variant="info" to="/opportunities">
              Lanjut ke Peluang →
            </Button>
          </div>
        </>
      )}
    </Card>
  );
}