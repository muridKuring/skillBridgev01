import type { FormEvent } from 'react';
import { INCOME_PRESETS, LEVEL_HINT, MAX_SKILLS, SKILL_LEVELS, SKILL_SUGGESTIONS } from '../../data/skillProfileData';
import type { ProfileErrors, SkillProfile } from '../../types/skill';
import { cn } from '../../utils/cn';
import { formatRupiah, formatRupiahCompact, parseRupiah } from '../../utils/formatCurrency';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import Card from '../ui/Card';
import Input from '../ui/Input';
import ProgressBar from '../ui/ProgressBar';
import SkillTagInput from './SkillTagInput';

interface SkillProfileFormProps {
  draft: SkillProfile;
  errors: ProfileErrors;
  completeness: { percent: number; missing: string[] };
  dirty: boolean;
  analyzing: boolean;
  saving: boolean;
  onChange: (patch: Partial<SkillProfile>) => void;
  onAnalyze: () => void;
  onSave: () => void;
}

export default function SkillProfileForm({
  draft,
  errors,
  completeness,
  dirty,
  analyzing,
  saving,
  onChange,
  onAnalyze,
  onSave,
}: SkillProfileFormProps) {
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSave();
  };
  const complete = completeness.percent === 100;

  return (
    <Card
      title="Profil Skill"
      eyebrow="01"
      eyebrowInline
      index={0}
      badge={<Badge tone={complete ? 'yellow' : 'neutral'}>{completeness.percent}% lengkap</Badge>}
    >
      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        <div>
          <ProgressBar value={completeness.percent} label="Kelengkapan profil" tone={complete ? 'yellow' : 'blue'} />
          <p className="mt-1.5 text-xs text-slate-600" aria-live="polite">
            {complete ? 'Profil lengkap. Siap dianalisis agen.' : `Lengkapi: ${completeness.missing.join(', ')}.`}
          </p>
        </div>

        <SkillTagInput
          label="Skill Utama"
          value={draft.skills}
          onChange={(skills) => onChange({ skills })}
          suggestions={SKILL_SUGGESTIONS}
          max={MAX_SKILLS}
          error={errors.skills}
        />

        <fieldset>
          <legend className="mb-1.5 block text-xs font-bold text-slate-900">Level Kemampuan</legend>
          <div role="radiogroup" className="grid grid-cols-3 gap-2">
            {SKILL_LEVELS.map((level) => {
              const active = draft.level === level;
              return (
                <button
                  key={level}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onChange({ level })}
                  className={cn(
                    'cursor-pointer rounded-lg border-2 border-slate-900 px-2 py-2.5 text-sm font-bold text-slate-950 transition-all',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A84FF] focus-visible:ring-offset-2',
                    active ? 'bg-[#FFD600] shadow-[2px_2px_0px_#0f172a]' : 'bg-[#FAF6EE] hover:bg-[#FFF7CC]',
                  )}
                >
                  {level}
                </button>
              );
            })}
          </div>
          <p className="mt-1.5 text-xs text-slate-600">{LEVEL_HINT[draft.level]}</p>
        </fieldset>

        <Input
          label="Proyek yang Pernah Dibuat"
          value={draft.projects}
          onChange={(e) => onChange({ projects: e.target.value })}
          placeholder="Contoh: Redesign web portofolio, aplikasi kantin"
          hint="Pisahkan dengan koma. Makin banyak bukti, makin tinggi keyakinan analisis."
          autoComplete="off"
        />

        <Input
          label="Minat"
          value={draft.interest}
          onChange={(e) => onChange({ interest: e.target.value })}
          placeholder="Contoh: Membantu UMKM tampil digital"
          autoComplete="off"
        />

        <div className="grid gap-5 sm:grid-cols-2">
          <Input
            label="Waktu Luang per Minggu"
            type="number"
            inputMode="numeric"
            min={1}
            max={80}
            suffix="Jam"
            value={draft.hoursPerWeek || ''}
            onChange={(e) => onChange({ hoursPerWeek: Number(e.target.value) })}
            error={errors.hoursPerWeek}
          />
          <div>
            <Input
              label="Target Penghasilan per Bulan"
              inputMode="numeric"
              autoComplete="off"
              value={draft.incomeTarget ? formatRupiah(draft.incomeTarget) : ''}
              onChange={(e) => onChange({ incomeTarget: parseRupiah(e.target.value) })}
              placeholder="Rp0"
              error={errors.incomeTarget}
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {INCOME_PRESETS.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => onChange({ incomeTarget: n })}
                  className={cn(
                    'cursor-pointer rounded-full border-2 px-2.5 py-0.5 text-[11px] font-bold transition-colors',
                    draft.incomeTarget === n
                      ? 'border-slate-900 bg-[#FFD600] text-slate-950'
                      : 'border-dashed border-slate-400 text-slate-700 hover:border-slate-900 hover:bg-[#FFF7CC]',
                  )}
                >
                  {formatRupiahCompact(n)}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t-2 border-slate-900 pt-4 sm:flex-row sm:items-center">
          <Button variant="primary" onClick={onAnalyze} loading={analyzing} disabled={saving} className="w-full sm:w-auto">
            {analyzing ? 'Menganalisis…' : 'Analisis Skill →'}
          </Button>
          <Button type="submit" loading={saving} disabled={analyzing || !dirty} className="w-full sm:w-auto">
            {dirty ? 'Simpan Profil' : 'Tersimpan ✓'}
          </Button>
          <p className="text-xs font-bold text-slate-600 sm:ml-auto" aria-live="polite">
            {dirty ? '● Perubahan belum disimpan' : ''}
          </p>
        </div>
      </form>
    </Card>
  );
}