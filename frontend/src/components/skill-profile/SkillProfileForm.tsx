import type { FormEvent } from 'react';
import {
  INTEREST_LEVEL_LABELS,
  PROFICIENCY_LEVEL_LABELS,
} from '../../constants/labels';
import {
  MAX_PROJECTS_PER_SKILL,
  MAX_SKILLS,
  SKILL_CATEGORIES,
  createEmptySampleProject,
  createEmptySkillItem,
} from '../../services/skillService';
import type {
  DraftSkillItem,
  InterestLevel,
  ProficiencyLevel,
  ProfileErrors,
  SkillProfileDraft,
} from '../../types/skill';
import { cn } from '../../utils/cn';
import {
  formatRupiah,
  formatRupiahCompact,
  parseRupiah,
} from '../../utils/formatCurrency';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import Card from '../ui/Card';
import Input from '../ui/Input';
import ProgressBar from '../ui/ProgressBar';

const INCOME_PRESETS = [500_000, 1_000_000, 1_500_000, 3_000_000, 5_000_000];
const PROFICIENCY_OPTIONS: ProficiencyLevel[] = [
  'beginner',
  'intermediate',
  'advanced',
];
const INTEREST_OPTIONS: InterestLevel[] = ['low', 'medium', 'high'];

const TEXTAREA_CLASS =
  'w-full rounded-lg border-2 border-slate-900 bg-[#FAF6EE] px-3.5 py-2.5 text-sm text-slate-950 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#0A84FF] disabled:opacity-60';
const FIELD_INPUT_CLASS =
  'w-full rounded-lg border-2 border-slate-900 bg-white px-3 py-2 text-sm text-slate-950 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#0A84FF] disabled:opacity-60';

interface SkillProfileFormProps {
  draft: SkillProfileDraft;
  goalNote: string;
  errors: ProfileErrors;
  completeness: { percent: number; missing: string[] };
  dirty: boolean;
  analyzing: boolean;
  saving: boolean;
  onChange: (patch: Partial<SkillProfileDraft>) => void;
  onGoalNoteChange: (value: string) => void;
  onAnalyze: () => void;
  onSave: () => void;
}

export default function SkillProfileForm({
  draft,
  goalNote,
  errors,
  completeness,
  dirty,
  analyzing,
  saving,
  onChange,
  onGoalNoteChange,
  onAnalyze,
  onSave,
}: SkillProfileFormProps) {
  const isBusy = saving || analyzing;
  const complete = completeness.percent === 100;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSave();
  };

  const addSkill = () => {
    if (draft.skills.length >= MAX_SKILLS || isBusy) return;
    onChange({ skills: [...draft.skills, createEmptySkillItem()] });
  };

  const removeSkill = (localKey: string) => {
    if (isBusy) return;
    onChange({ skills: draft.skills.filter((s) => s.localKey !== localKey) });
  };

  const updateSkill = (localKey: string, patch: Partial<DraftSkillItem>) => {
    onChange({
      skills: draft.skills.map((s) =>
        s.localKey === localKey ? { ...s, ...patch } : s,
      ),
    });
  };

  const addProject = (skill: DraftSkillItem) => {
    if (skill.sample_projects.length >= MAX_PROJECTS_PER_SKILL || isBusy) return;
    updateSkill(skill.localKey, {
      sample_projects: [...skill.sample_projects, createEmptySampleProject()],
    });
  };

  const updateProject = (
    skill: DraftSkillItem,
    index: number,
    patch: Partial<{ title: string; description: string; url: string }>,
  ) => {
    updateSkill(skill.localKey, {
      sample_projects: skill.sample_projects.map((p, i) =>
        i === index ? { ...p, ...patch } : p,
      ),
    });
  };

  const removeProject = (skill: DraftSkillItem, index: number) => {
    if (isBusy) return;
    updateSkill(skill.localKey, {
      sample_projects: skill.sample_projects.filter((_, i) => i !== index),
    });
  };

  return (
    <Card
      title="Profil Skill"
      eyebrow="01"
      eyebrowInline
      index={0}
      badge={
        <Badge tone={complete ? 'yellow' : 'neutral'}>
          {completeness.percent}% lengkap
        </Badge>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-6" noValidate>
        <div>
          <ProgressBar
            value={completeness.percent}
            label="Kelengkapan profil"
            tone={complete ? 'yellow' : 'blue'}
          />
          <p className="mt-1.5 text-xs text-slate-600" aria-live="polite">
            {complete
              ? 'Profil lengkap. Siap dianalisis oleh AI Agent.'
              : `Lengkapi: ${completeness.missing.join(', ')}.`}
          </p>
        </div>

        {/* Tujuan utama (wajib min 10 karakter sesuai profileValidator) */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor="sp-goal"
              className="text-xs font-bold text-slate-900"
            >
              Tujuan Utama (30–90 Hari)
            </label>
            <span className="text-[11px] font-bold text-slate-500">
              {draft.goal_statement.trim().length}/1000
            </span>
          </div>
          <textarea
            id="sp-goal"
            rows={3}
            maxLength={1000}
            disabled={isBusy}
            value={draft.goal_statement}
            onChange={(e) => onChange({ goal_statement: e.target.value })}
            placeholder="Contoh: Mendapatkan klien UMKM lokal pertama dari jasa landing page dan desain antarmuka dalam 30 hari."
            aria-invalid={Boolean(errors.goal_statement) || undefined}
            className={cn(
              TEXTAREA_CLASS,
              errors.goal_statement && 'border-red-600',
            )}
          />
          <p
            className={cn(
              'mt-1 text-xs',
              errors.goal_statement
                ? 'font-bold text-red-700'
                : 'text-slate-600',
            )}
          >
            {errors.goal_statement ??
              'Minimal 10 karakter agar AI Agent dapat merumuskan peluang yang tepat.'}
          </p>
        </div>

        {/* Waktu luang & target penghasilan */}
        <div className="grid gap-5 sm:grid-cols-2">
          <Input
            label="Waktu Luang per Minggu"
            type="number"
            inputMode="numeric"
            min={1}
            max={168}
            step={1}
            suffix="Jam"
            disabled={isBusy}
            value={draft.weekly_available_hours || ''}
            onChange={(e) =>
              onChange({
                weekly_available_hours: Math.round(Number(e.target.value)),
              })
            }
            error={errors.weekly_available_hours}
          />

          <div>
            <Input
              label="Target Penghasilan per Bulan"
              inputMode="numeric"
              autoComplete="off"
              disabled={isBusy}
              value={draft.income_target ? formatRupiah(draft.income_target) : ''}
              onChange={(e) =>
                onChange({ income_target: parseRupiah(e.target.value) })
              }
              placeholder="Rp0"
              error={errors.income_target}
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {INCOME_PRESETS.map((n) => (
                <button
                  key={n}
                  type="button"
                  disabled={isBusy}
                  onClick={() => onChange({ income_target: n })}
                  className={cn(
                    'cursor-pointer rounded-full border-2 px-2.5 py-0.5 text-[11px] font-bold transition-colors disabled:opacity-60',
                    draft.income_target === n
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

        {/* Catatan ringkas opsional */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor="sp-notes"
              className="text-xs font-bold text-slate-900"
            >
              Catatan Ringkas Profil (Opsional)
            </label>
            <span className="text-[11px] font-bold text-slate-500">
              {draft.summary_notes.trim().length}/2000
            </span>
          </div>
          <textarea
            id="sp-notes"
            rows={2}
            maxLength={2000}
            disabled={isBusy}
            value={draft.summary_notes}
            onChange={(e) => onChange({ summary_notes: e.target.value })}
            placeholder="Contoh: Pelajar SMK RPL yang terbiasa membuat halaman web responsif dengan Tailwind CSS dan prototipe Figma."
            className={cn(
              TEXTAREA_CLASS,
              errors.summary_notes && 'border-red-600',
            )}
          />
          {errors.summary_notes && (
            <p className="mt-1 text-xs font-bold text-red-700">
              {errors.summary_notes}
            </p>
          )}
        </div>

        {/* Daftar Keahlian Terstruktur */}
        <section className="space-y-3 border-t-2 border-slate-900 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-slate-950">
                Daftar Keahlian ({draft.skills.length}/{MAX_SKILLS})
              </h3>
              <p className="text-xs text-slate-600">
                Setiap keahlian menyimpan kategori, level, minat, dan bukti proyek.
              </p>
            </div>
            <Button
              type="button"
              onClick={addSkill}
              disabled={isBusy || draft.skills.length >= MAX_SKILLS}
            >
              + Tambah Keahlian
            </Button>
          </div>

          {errors.skills && (
            <p
              role="alert"
              className="rounded-lg border-2 border-red-600 bg-red-50 px-3 py-2 text-xs font-bold text-red-700"
            >
              {errors.skills}
            </p>
          )}

          {draft.skills.length === 0 ? (
            <div className="rounded-xl border-2 border-dashed border-slate-400 bg-[#FAF6EE] p-5 text-center">
              <p className="text-sm font-bold text-slate-800">
                Belum ada keahlian ditambahkan
              </p>
              <p className="mt-1 text-xs text-slate-600">
                Klik tombol &ldquo;+ Tambah Keahlian&rdquo; untuk memasukkan skill utama Anda.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {draft.skills.map((skill, idx) => {
                const sErr = errors.skillItems?.[skill.localKey];
                const datalistId = `skill-categories-${skill.localKey}`;
                return (
                  <div
                    key={skill.localKey}
                    className="rounded-xl border-2 border-slate-900 bg-[#FAF6EE] p-4 shadow-[3px_3px_0px_#0f172a]"
                  >
                    <div className="mb-3 flex items-center justify-between gap-2 border-b border-slate-300 pb-2">
                      <span className="text-xs font-extrabold text-slate-900">
                        Keahlian #{idx + 1}
                        {skill.id ? '' : ' · Baru'}
                      </span>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => removeSkill(skill.localKey)}
                        className="cursor-pointer rounded-md border-2 border-slate-900 bg-white px-2.5 py-0.5 text-[11px] font-bold text-red-700 hover:bg-red-50 disabled:opacity-60"
                      >
                        Hapus
                      </button>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor={`skill-name-${skill.localKey}`}
                          className="mb-1 block text-xs font-bold text-slate-900"
                        >
                          Nama Keahlian
                        </label>
                        <input
                          id={`skill-name-${skill.localKey}`}
                          type="text"
                          maxLength={150}
                          disabled={isBusy}
                          value={skill.skill_name}
                          onChange={(e) =>
                            updateSkill(skill.localKey, {
                              skill_name: e.target.value,
                            })
                          }
                          placeholder="Contoh: Desain UI/UX (Figma)"
                          className={cn(
                            FIELD_INPUT_CLASS,
                            sErr?.skill_name && 'border-red-600',
                          )}
                        />
                        {sErr?.skill_name && (
                          <p className="mt-1 text-xs font-bold text-red-700">
                            {sErr.skill_name}
                          </p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor={`skill-cat-${skill.localKey}`}
                          className="mb-1 block text-xs font-bold text-slate-900"
                        >
                          Kategori
                        </label>
                        <input
                          id={`skill-cat-${skill.localKey}`}
                          list={datalistId}
                          type="text"
                          maxLength={100}
                          disabled={isBusy}
                          value={skill.category}
                          onChange={(e) =>
                            updateSkill(skill.localKey, {
                              category: e.target.value,
                            })
                          }
                          placeholder="Pilih atau tulis kategori"
                          className={cn(
                            FIELD_INPUT_CLASS,
                            sErr?.category && 'border-red-600',
                          )}
                        />
                        <datalist id={datalistId}>
                          {SKILL_CATEGORIES.map((cat) => (
                            <option key={cat} value={cat} />
                          ))}
                        </datalist>
                        {sErr?.category && (
                          <p className="mt-1 text-xs font-bold text-red-700">
                            {sErr.category}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <fieldset>
                        <legend className="mb-1 block text-xs font-bold text-slate-900">
                          Level Kemampuan
                        </legend>
                        <div role="radiogroup" className="grid grid-cols-3 gap-1.5">
                          {PROFICIENCY_OPTIONS.map((lvl) => {
                            const active = skill.proficiency_level === lvl;
                            return (
                              <button
                                key={lvl}
                                type="button"
                                role="radio"
                                aria-checked={active}
                                disabled={isBusy}
                                onClick={() =>
                                  updateSkill(skill.localKey, {
                                    proficiency_level: lvl,
                                  })
                                }
                                className={cn(
                                  'cursor-pointer rounded-md border-2 border-slate-900 px-1.5 py-1.5 text-xs font-bold transition-all disabled:opacity-60',
                                  active
                                    ? 'bg-[#FFD600] text-slate-950 shadow-[2px_2px_0px_#0f172a]'
                                    : 'bg-white text-slate-800 hover:bg-[#FFF7CC]',
                                )}
                              >
                                {PROFICIENCY_LEVEL_LABELS[lvl]}
                              </button>
                            );
                          })}
                        </div>
                      </fieldset>

                      <fieldset>
                        <legend className="mb-1 block text-xs font-bold text-slate-900">
                          Tingkat Minat
                        </legend>
                        <div role="radiogroup" className="grid grid-cols-3 gap-1.5">
                          {INTEREST_OPTIONS.map((lvl) => {
                            const active = skill.interest_level === lvl;
                            return (
                              <button
                                key={lvl}
                                type="button"
                                role="radio"
                                aria-checked={active}
                                disabled={isBusy}
                                onClick={() =>
                                  updateSkill(skill.localKey, {
                                    interest_level: lvl,
                                  })
                                }
                                className={cn(
                                  'cursor-pointer rounded-md border-2 border-slate-900 px-1.5 py-1.5 text-xs font-bold transition-all disabled:opacity-60',
                                  active
                                    ? 'bg-[#0A84FF] text-white shadow-[2px_2px_0px_#0f172a]'
                                    : 'bg-white text-slate-800 hover:bg-blue-50',
                                )}
                              >
                                {INTEREST_LEVEL_LABELS[lvl]}
                              </button>
                            );
                          })}
                        </div>
                      </fieldset>
                    </div>

                    {/* Contoh Proyek */}
                    <div className="mt-4 border-t border-slate-300 pt-3">
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900">
                          Contoh Proyek ({skill.sample_projects.length}/{MAX_PROJECTS_PER_SKILL})
                        </span>
                        <button
                          type="button"
                          disabled={
                            isBusy ||
                            skill.sample_projects.length >= MAX_PROJECTS_PER_SKILL
                          }
                          onClick={() => addProject(skill)}
                          className="cursor-pointer rounded-full border-2 border-dashed border-slate-600 bg-white px-2.5 py-0.5 text-[11px] font-bold text-slate-900 hover:border-slate-900 hover:bg-[#FFF7CC] disabled:opacity-60"
                        >
                          + Tambah Proyek
                        </button>
                      </div>

                      {skill.sample_projects.length === 0 ? (
                        <p className="text-xs text-slate-600">
                          Opsional — menambahkan bukti proyek akan meningkatkan keyakinan analisis AI.
                        </p>
                      ) : (
                        <div className="space-y-2.5">
                          {skill.sample_projects.map((proj, pIdx) => {
                            const pErr = sErr?.sample_projects?.[pIdx];
                            return (
                              <div
                                key={`${skill.localKey}-proj-${pIdx}`}
                                className="rounded-lg border-2 border-slate-900 bg-white p-3"
                              >
                                <div className="mb-2 flex items-center justify-between">
                                  <span className="text-[11px] font-bold text-slate-600">
                                    Proyek #{pIdx + 1}
                                  </span>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => removeProject(skill, pIdx)}
                                    className="cursor-pointer text-[11px] font-bold text-red-700 hover:underline disabled:opacity-60"
                                  >
                                    Hapus proyek
                                  </button>
                                </div>
                                <div className="space-y-2">
                                  <div>
                                    <input
                                      type="text"
                                      maxLength={200}
                                      disabled={isBusy}
                                      value={proj.title}
                                      onChange={(e) =>
                                        updateProject(skill, pIdx, {
                                          title: e.target.value,
                                        })
                                      }
                                      placeholder="Judul proyek (wajib)"
                                      className={cn(
                                        FIELD_INPUT_CLASS,
                                        pErr?.title && 'border-red-600',
                                      )}
                                    />
                                    {pErr?.title && (
                                      <p className="mt-0.5 text-[11px] font-bold text-red-700">
                                        {pErr.title}
                                      </p>
                                    )}
                                  </div>
                                  <div>
                                    <textarea
                                      rows={2}
                                      maxLength={1000}
                                      disabled={isBusy}
                                      value={proj.description}
                                      onChange={(e) =>
                                        updateProject(skill, pIdx, {
                                          description: e.target.value,
                                        })
                                      }
                                      placeholder="Deskripsi singkat hasil yang dikerjakan (wajib)"
                                      className={cn(
                                        FIELD_INPUT_CLASS,
                                        pErr?.description && 'border-red-600',
                                      )}
                                    />
                                    {pErr?.description && (
                                      <p className="mt-0.5 text-[11px] font-bold text-red-700">
                                        {pErr.description}
                                      </p>
                                    )}
                                  </div>
                                  <div>
                                    <input
                                      type="url"
                                      disabled={isBusy}
                                      value={proj.url}
                                      onChange={(e) =>
                                        updateProject(skill, pIdx, {
                                          url: e.target.value,
                                        })
                                      }
                                      placeholder="Tautan proyek (opsional, https://...)"
                                      className={cn(
                                        FIELD_INPUT_CLASS,
                                        pErr?.url && 'border-red-600',
                                      )}
                                    />
                                    {pErr?.url && (
                                      <p className="mt-0.5 text-[11px] font-bold text-red-700">
                                        {pErr.url}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Catatan Opsional Khusus Saat Menjalankan Workflow 1 */}
        <div className="border-t-2 border-slate-900 pt-4">
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor="sp-goal-note"
              className="text-xs font-bold text-slate-900"
            >
              Catatan Tambahan untuk Analisis Agen (Opsional)
            </label>
            <span className="text-[11px] font-bold text-slate-500">
              {goalNote.trim().length}/500
            </span>
          </div>
          <input
            id="sp-goal-note"
            type="text"
            maxLength={500}
            disabled={isBusy}
            value={goalNote}
            onChange={(e) => onGoalNoteChange(e.target.value)}
            placeholder="Contoh: Fokuskan riset peluang pada UMKM kuliner atau jasa lokal sekitar."
            className={cn(
              TEXTAREA_CLASS,
              'py-2',
            )}
          />
        </div>

        {/* Tombol Aksi */}
        <div className="flex flex-col gap-3 border-t-2 border-slate-900 pt-4 sm:flex-row sm:items-center">
          <Button
            type="button"
            variant="primary"
            onClick={onAnalyze}
            loading={analyzing}
            disabled={saving}
            className="w-full sm:w-auto"
          >
            {analyzing ? 'Menganalisis…' : 'Analisis Skill →'}
          </Button>
          <Button
            type="submit"
            loading={saving}
            disabled={analyzing || !dirty}
            className="w-full sm:w-auto"
          >
            {dirty ? 'Simpan Profil' : 'Tersimpan ✓'}
          </Button>
          <p
            className="text-xs font-bold text-slate-600 sm:ml-auto"
            aria-live="polite"
          >
            {dirty ? '● Perubahan belum disimpan' : ''}
          </p>
        </div>
      </form>
    </Card>
  );
}