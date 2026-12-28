import { useState, type FormEvent } from 'react';
import {
  INTEREST_LEVEL_LABELS,
  PROFICIENCY_LEVEL_LABELS,
} from '../../constants/labels';
import {
  MAX_PROJECTS_PER_SKILL,
  MAX_PUBLIC_CONTACTS,
  MAX_SKILLS,
  SKILL_CATEGORIES,
  createEmptyPublicContact,
  createEmptySampleProject,
  createEmptySkillItem,
  isValidHttpsUrl,
} from '../../services/skillService';
import type {
  DraftPublicContact,
  DraftSampleProject,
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
import ComboboxInput from '../ui/ComboboxInput';
import { Icon } from '../ui/Icons';
import Input from '../ui/Input';
import ProgressBar from '../ui/ProgressBar';
import ApprovalModal from '../ui/ApprovalModal';
import { paths } from '../../routes/paths';
import { useToast } from '../../context/ToastContext.tsx';

const INCOME_PRESETS = [500_000, 1_000_000, 1_500_000, 3_000_000, 5_000_000];
const CONTACT_LABEL_PRESETS = [
  'WhatsApp',
  'Email',
  'LinkedIn',
  'GitHub',
  'Instagram',
  'Behance',
] as const;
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
  errors: ProfileErrors;
  completeness: { percent: number; missing: string[] };
  dirty: boolean;
  saving: boolean;
  hasAnalysis: boolean;
  profileReady: boolean;
  profileBlockReason: string | null;
  onChange: (patch: Partial<SkillProfileDraft>) => void;
  onSave: () => void;
}

type DeleteTarget =
  | { kind: 'contact'; index: number; label: string }
  | { kind: 'skill'; localKey: string; name: string }
  | { kind: 'project'; skill: DraftSkillItem; index: number; title: string };

export default function SkillProfileForm({
  draft,
  errors,
  completeness,
  dirty,
  saving,
  hasAnalysis,
  profileReady,
  profileBlockReason,
  onChange,
  onSave,
}: SkillProfileFormProps) {
  const showToast = useToast();
  const [failedPhotoUrl, setFailedPhotoUrl] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);

  const isBusy = saving;
  const complete = completeness.percent === 100;
  const cleanPhotoUrl = draft.photo_url.trim();
  const hasPublicData = Boolean(
    draft.public_email.trim() ||
      cleanPhotoUrl ||
      draft.public_contacts.length,
  );
  const [publicDetailsOpen, setPublicDetailsOpen] = useState(hasPublicData);
  const showPhotoPreview =
    isValidHttpsUrl(cleanPhotoUrl) && failedPhotoUrl !== cleanPhotoUrl;
  const workspaceCtaLabel = hasAnalysis
    ? 'Lihat / Jalankan Ulang di Ruang Kerja AI →'
    : profileReady
      ? 'Jalankan Analisis di Ruang Kerja AI →'
      : 'Ke Ruang Kerja AI →';

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSave();
  };

  const addContact = () => {
    if (draft.public_contacts.length >= MAX_PUBLIC_CONTACTS || isBusy) return;
    onChange({
      public_contacts: [...draft.public_contacts, createEmptyPublicContact()],
    });
  };

  const updateContact = (index: number, patch: Partial<DraftPublicContact>) => {
    onChange({
      public_contacts: draft.public_contacts.map((c, i) =>
        i === index ? { ...c, ...patch } : c,
      ),
    });
  };

  const removeContact = (index: number) => {
    if (isBusy) return;
    onChange({
      public_contacts: draft.public_contacts.filter((_, i) => i !== index),
    });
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
    patch: Partial<DraftSampleProject>,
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

  const confirmDelete = () => {
    if (!deleteTarget || isBusy) return;
    const deletedItem =
      deleteTarget.kind === 'contact'
        ? `Kontak “${deleteTarget.label}”`
        : deleteTarget.kind === 'skill'
          ? `Keahlian “${deleteTarget.name}”`
          : `Contoh proyek “${deleteTarget.title}”`;
    switch (deleteTarget.kind) {
      case 'contact':
        removeContact(deleteTarget.index);
        break;
      case 'skill':
        removeSkill(deleteTarget.localKey);
        break;
      case 'project':
        removeProject(deleteTarget.skill, deleteTarget.index);
        break;
    }
    setDeleteTarget(null);
    showToast(
      `${deletedItem} dihapus dari formulir. Simpan Profil untuk menerapkan perubahan.`,
      'info',
    );
  };

  const deleteDialog = (() => {
    if (!deleteTarget) return null;
    switch (deleteTarget.kind) {
      case 'contact':
        return {
          title: 'Hapus kontak publik?',
          description: `Kontak “${deleteTarget.label}” akan dihapus dari profil.`,
        };
      case 'skill':
        return {
          title: 'Hapus keahlian?',
          description: `Keahlian “${deleteTarget.name}” beserta semua contoh proyeknya akan dihapus dari profil.`,
        };
      case 'project':
        return {
          title: 'Hapus contoh proyek?',
          description: `Contoh proyek “${deleteTarget.title}” akan dihapus dari keahlian “${deleteTarget.skill.skill_name || 'ini'}”.`,
        };
    }
  })();

  return (
    <Card
      title="Data Profil & Keahlian"
      index={0}
      className="border-t-[3px]"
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
              ? dirty
                ? 'Profil lengkap. Simpan perubahan agar analisis menggunakan data terbaru.'
                : hasAnalysis
                  ? 'Profil tersimpan. Lihat hasil analisis di samping atau jalankan ulang di Ruang Kerja AI.'
                  : 'Profil siap. Jalankan analisis di Ruang Kerja AI untuk melihat kekuatan dan peluang.'
              : `Lengkapi: ${completeness.missing.join(', ')}.`}
          </p>
        </div>

        {/* Tujuan utama */}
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

        {/* Identitas Publik Portofolio (Opsional) */}
        <details
          open={publicDetailsOpen}
          onToggle={(event) => setPublicDetailsOpen(event.currentTarget.open)}
          className="group space-y-4 border-t-2 border-slate-900 pt-5"
        >
          <summary className="flex cursor-pointer list-none items-start justify-between gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A84FF] focus-visible:ring-offset-2">
            <div>
              <h3 className="text-sm font-extrabold text-slate-950">
                Identitas Publik Portofolio
              </h3>
              <p className="text-xs text-slate-600">
                Opsional — isi hanya jika ingin ditampilkan di portofolio.
              </p>
            </div>
            <span className="flex shrink-0 items-center gap-2 pt-0.5 text-[11px] font-bold text-slate-600">
              {hasPublicData && 'Terisi'}
              <Icon
                name="chevron"
                className="h-4 w-4 transition-transform group-open:rotate-180"
              />
            </span>
          </summary>

          <p className="text-xs leading-relaxed text-slate-600">
            Data ini dipakai langsung oleh AI saat menyusun portofolio agar
            tidak mengarang foto, email, atau tautan kontak. Kosongkan jika
            belum ingin ditampilkan.
          </p>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="sp-public-email"
                className="mb-1 block text-xs font-bold text-slate-900"
              >
                Email Publik (Form Kontak)
              </label>
              <input
                id="sp-public-email"
                type="email"
                maxLength={254}
                disabled={isBusy}
                value={draft.public_email}
                onChange={(e) => onChange({ public_email: e.target.value })}
                placeholder="nama@domain.com"
                aria-invalid={Boolean(errors.public_email) || undefined}
                className={cn(
                  FIELD_INPUT_CLASS,
                  errors.public_email && 'border-red-600',
                )}
              />
              {errors.public_email && (
                <p className="mt-1 text-xs font-bold text-red-700">
                  {errors.public_email}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="sp-photo-url"
                className="mb-1 block text-xs font-bold text-slate-900"
              >
                URL Foto Profil (HTTPS)
              </label>
              <div className="flex items-start gap-2.5">
                <div className="min-w-0 flex-1">
                  <input
                    id="sp-photo-url"
                    type="url"
                    maxLength={1000}
                    disabled={isBusy}
                    value={draft.photo_url}
                    onChange={(e) => {
                      setFailedPhotoUrl(null);
                      onChange({ photo_url: e.target.value });
                    }}
                    placeholder="https://..."
                    aria-invalid={Boolean(errors.photo_url) || undefined}
                    className={cn(
                      FIELD_INPUT_CLASS,
                      errors.photo_url && 'border-red-600',
                    )}
                  />
                  {errors.photo_url ? (
                    <p className="mt-1 text-xs font-bold text-red-700">
                      {errors.photo_url}
                    </p>
                  ) : (
                    <p className="mt-1 text-[11px] text-slate-600">
                      Wajib diawali <span className="font-mono">https://</span>.
                    </p>
                  )}
                </div>
                {showPhotoPreview && (
                  <img
                    src={cleanPhotoUrl}
                    alt="Pratinjau foto profil"
                    referrerPolicy="no-referrer"
                    onError={() => setFailedPhotoUrl(cleanPhotoUrl)}
                    className="h-10 w-10 shrink-0 rounded-full border-2 border-slate-900 object-cover"
                  />
                )}
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-900">
                Kontak Publik ({draft.public_contacts.length}/{MAX_PUBLIC_CONTACTS})
              </span>
              <button
                type="button"
                disabled={
                  isBusy || draft.public_contacts.length >= MAX_PUBLIC_CONTACTS
                }
                onClick={addContact}
                className="cursor-pointer rounded-full border-2 border-dashed border-slate-600 bg-white px-2.5 py-0.5 text-[11px] font-bold text-slate-900 hover:border-slate-900 hover:bg-[#FFF7CC] disabled:opacity-60"
              >
                + Tambah Kontak
              </button>
            </div>

            {errors.public_contacts && (
              <p className="text-xs font-bold text-red-700">
                {errors.public_contacts}
              </p>
            )}

            {draft.public_contacts.length === 0 ? (
              <p className="text-xs text-slate-600">
                Contoh: WhatsApp (<span className="font-mono">https://wa.me/62...</span>),
                GitHub, LinkedIn, atau Email (<span className="font-mono">mailto:...</span>).
              </p>
            ) : (
              <div className="space-y-2">
                {draft.public_contacts.map((contact, cIdx) => {
                  const cErr = errors.publicContactItems?.[cIdx];
                  return (
                    <div
                      key={`contact-${cIdx}`}
                      className="rounded-lg border border-slate-200 bg-slate-50 p-3"
                    >
                      <div className="grid gap-2.5 sm:grid-cols-[180px_1fr_auto] sm:items-start">
                        <div>
                          <label
                            htmlFor={`sp-contact-label-${cIdx}`}
                            className="sr-only"
                          >
                            Label kontak #{cIdx + 1}
                          </label>
                          <ComboboxInput
                            id={`sp-contact-label-${cIdx}`}
                            label={`Label kontak #${cIdx + 1}`}
                            options={CONTACT_LABEL_PRESETS}
                            maxLength={50}
                            disabled={isBusy}
                            value={contact.label}
                            onChange={(label) =>
                              updateContact(cIdx, { label })
                            }
                            placeholder="Label (mis. WhatsApp)"
                            invalid={Boolean(cErr?.label)}
                            className={cn(FIELD_INPUT_CLASS, cErr?.label && 'border-red-600')}
                          />
                          {cErr?.label && (
                            <p className="mt-0.5 text-[11px] font-bold text-red-700">
                              {cErr.label}
                            </p>
                          )}
                        </div>

                        <div>
                          <label
                            htmlFor={`sp-contact-url-${cIdx}`}
                            className="sr-only"
                          >
                            URL kontak #{cIdx + 1}
                          </label>
                          <input
                            id={`sp-contact-url-${cIdx}`}
                            type="text"
                            maxLength={500}
                            disabled={isBusy}
                            value={contact.url}
                            onChange={(e) =>
                              updateContact(cIdx, { url: e.target.value })
                            }
                            placeholder="https://... atau mailto:..."
                            aria-invalid={Boolean(cErr?.url) || undefined}
                            className={cn(
                              FIELD_INPUT_CLASS,
                              cErr?.url && 'border-red-600',
                            )}
                          />
                          {cErr?.url && (
                            <p className="mt-0.5 text-[11px] font-bold text-red-700">
                              {cErr.url}
                            </p>
                          )}
                        </div>

                        <button
                          type="button"
                          disabled={isBusy}
                          aria-label={`Hapus kontak ${contact.label.trim() || `#${cIdx + 1}`}`}
                          onClick={() =>
                            setDeleteTarget({
                              kind: 'contact',
                              index: cIdx,
                              label: contact.label.trim() || `Kontak #${cIdx + 1}`,
                            })
                          }
                          className="cursor-pointer rounded-md border-2 border-slate-900 bg-white px-2.5 py-2 text-[11px] font-bold text-red-700 hover:bg-red-50 disabled:opacity-60"
                        >
                          Hapus
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </details>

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
                return (
                  <div
                    key={skill.localKey}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-4"
                  >
                    <div className="mb-3 flex items-center justify-between gap-2 border-b border-slate-300 pb-2">
                      <span className="text-xs font-extrabold text-slate-900">
                        Keahlian #{idx + 1}
                        {skill.id ? '' : ' · Baru'}
                      </span>
                      <button
                        type="button"
                        disabled={isBusy}
                        aria-label={`Hapus keahlian ${skill.skill_name.trim() || `#${idx + 1}`}`}
                        onClick={() =>
                          setDeleteTarget({
                            kind: 'skill',
                            localKey: skill.localKey,
                            name: skill.skill_name.trim() || `Keahlian #${idx + 1}`,
                          })
                        }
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
                        <ComboboxInput
                          id={`skill-cat-${skill.localKey}`}
                          label={`Kategori keahlian #${idx + 1}`}
                          options={SKILL_CATEGORIES}
                          maxLength={100}
                          disabled={isBusy}
                          value={skill.category}
                          onChange={(category) =>
                            updateSkill(skill.localKey, {
                              category,
                            })
                          }
                          placeholder="Pilih atau tulis kategori"
                          invalid={Boolean(sErr?.category)}
                          className={cn(FIELD_INPUT_CLASS, sErr?.category && 'border-red-600')}
                        />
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
                            const linkError = pErr?.link ?? pErr?.url;
                            return (
                              <div
                                key={`${skill.localKey}-proj-${pIdx}`}
                                className="rounded-lg border border-slate-200 bg-white p-3"
                              >
                                <div className="mb-2 flex items-center justify-between">
                                  <span className="text-[11px] font-bold text-slate-600">
                                    Proyek #{pIdx + 1}
                                  </span>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    aria-label={`Hapus proyek ${proj.title.trim() || `#${pIdx + 1}`}`}
                                    onClick={() =>
                                      setDeleteTarget({
                                        kind: 'project',
                                        skill,
                                        index: pIdx,
                                        title: proj.title.trim() || `Proyek #${pIdx + 1}`,
                                      })
                                    }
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

                                  <div className="grid gap-2 sm:grid-cols-2">
                                    <div>
                                      <input
                                        type="text"
                                        maxLength={100}
                                        disabled={isBusy}
                                        value={proj.role}
                                        onChange={(e) =>
                                          updateProject(skill, pIdx, {
                                            role: e.target.value,
                                          })
                                        }
                                        placeholder="Peran (opsional, mis. Frontend Dev)"
                                        className={cn(
                                          FIELD_INPUT_CLASS,
                                          pErr?.role && 'border-red-600',
                                        )}
                                      />
                                      {pErr?.role && (
                                        <p className="mt-0.5 text-[11px] font-bold text-red-700">
                                          {pErr.role}
                                        </p>
                                      )}
                                    </div>
                                    <div>
                                      <input
                                        type="text"
                                        maxLength={20}
                                        disabled={isBusy}
                                        value={proj.year}
                                        onChange={(e) =>
                                          updateProject(skill, pIdx, {
                                            year: e.target.value,
                                          })
                                        }
                                        placeholder="Tahun (opsional, mis. 2026)"
                                        className={cn(
                                          FIELD_INPUT_CLASS,
                                          pErr?.year && 'border-red-600',
                                        )}
                                      />
                                      {pErr?.year && (
                                        <p className="mt-0.5 text-[11px] font-bold text-red-700">
                                          {pErr.year}
                                        </p>
                                      )}
                                    </div>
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

                                  <div className="grid gap-2 sm:grid-cols-2">
                                    <div>
                                      <input
                                        type="url"
                                        maxLength={1000}
                                        disabled={isBusy}
                                        value={proj.image}
                                        onChange={(e) =>
                                          updateProject(skill, pIdx, {
                                            image: e.target.value,
                                          })
                                        }
                                        placeholder="URL gambar (opsional, https://...)"
                                        className={cn(
                                          FIELD_INPUT_CLASS,
                                          pErr?.image && 'border-red-600',
                                        )}
                                      />
                                      {pErr?.image && (
                                        <p className="mt-0.5 text-[11px] font-bold text-red-700">
                                          {pErr.image}
                                        </p>
                                      )}
                                    </div>
                                    <div>
                                      <input
                                        type="url"
                                        maxLength={500}
                                        disabled={isBusy}
                                        value={proj.link}
                                        onChange={(e) =>
                                          updateProject(skill, pIdx, {
                                            link: e.target.value,
                                            url: e.target.value,
                                          })
                                        }
                                        placeholder="Tautan proyek (opsional, https://...)"
                                        className={cn(
                                          FIELD_INPUT_CLASS,
                                          linkError && 'border-red-600',
                                        )}
                                      />
                                      {linkError && (
                                        <p className="mt-0.5 text-[11px] font-bold text-red-700">
                                          {linkError}
                                        </p>
                                      )}
                                    </div>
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

        {/* Tombol Aksi */}
        <div className="space-y-3 border-t-2 border-slate-900 pt-4 xl:sticky xl:bottom-3 xl:z-10 xl:-mx-5 xl:bg-white/95 xl:px-5 xl:py-3 xl:backdrop-blur-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button
              type="submit"
              variant={dirty ? 'primary' : 'secondary'}
              loading={saving}
              disabled={!dirty}
              className="w-full sm:w-auto"
            >
              {dirty ? 'Simpan Profil' : 'Tersimpan ✓'}
            </Button>
            <Button
              to={paths.aiWorkspace}
              variant={dirty ? 'secondary' : 'primary'}
              className="w-full sm:w-auto"
            >
              {workspaceCtaLabel}
            </Button>
            <p
              className="text-xs font-bold text-slate-600 sm:ml-auto"
              aria-live="polite"
            >
              {dirty ? '● Perubahan belum disimpan' : ''}
            </p>
          </div>
          {dirty ? (
            <p className="text-xs font-semibold text-amber-800">
              Simpan perubahan dulu agar analisis di Ruang Kerja AI membaca data
              profil terbaru.
            </p>
          ) : (
            !profileReady &&
            profileBlockReason && (
              <p className="text-xs font-semibold text-slate-700">
                {profileBlockReason}
              </p>
            )
          )}
        </div>
      </form>
      <ApprovalModal
        open={deleteTarget !== null}
        tone="danger"
        title={deleteDialog?.title ?? ''}
        description={deleteDialog?.description ?? ''}
        warning="Data yang dihapus tidak bisa dipulihkan dari formulir. Perubahan baru tersimpan setelah kamu menekan “Simpan Profil”."
        cancelLabel="Batal"
        confirmLabel="Ya, hapus"
        onConfirm={confirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </Card>
  );
}