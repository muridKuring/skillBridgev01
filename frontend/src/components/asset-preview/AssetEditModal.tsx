import { useState, type KeyboardEvent } from 'react';
import { ASSET_TYPE_LABELS } from '../../constants/labels';
import {
    isValidContactUrl,
    isValidEmailAddress,
    isValidHttpsUrl,
} from '../../services/skillService';
import type {
    BusinessAssetDTO,
    PortfolioContact,
    PortfolioContentJson,
    PortfolioProject,
    PortfolioService,
    UpdateAssetPayload,
} from '../../types/asset';
import type { ActionResult } from '../../types/skill';
import { cn } from '../../utils/cn';
import Button from '../ui/Button';
import Input from '../ui/Input';
import Modal from '../ui/Modal';

const MAX_CONTACTS = 10;
const MAX_PROJECTS = 20;
const MAX_SERVICES = 10;
const MAX_SKILLS = 30;

const FIELD_CLASS =
    'w-full rounded-lg border-2 border-slate-900 bg-white px-3 py-2 text-sm text-slate-950 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#0A84FF] disabled:opacity-60';
const SECTION_CLASS =
    'space-y-3 rounded-xl border-2 border-slate-900 bg-[#FAF6EE] p-4';

type EditMode = 'structured' | 'raw';

interface StructuredFieldErrors {
    name?: string;
    role?: string;
    photo?: string;
    email?: string;
    headline?: string;
    about?: string;
    contacts?: string;
    contactItems?: Record<number, { label?: string; url?: string }>;
    projects?: string;
    projectItems?: Record<
        number,
        {
            title?: string;
            role?: string;
            year?: string;
            image?: string;
            link?: string;
            description?: string;
        }
    >;
    services?: string;
    serviceItems?: Record<
        number,
        { name?: string; detail?: string; price?: string }
    >;
    skills?: string;
}

function clonePortfolioContent(src: PortfolioContentJson): PortfolioContentJson {
    return {
        name: src.name,
        role: src.role,
        photo: src.photo,
        email: src.email,
        headline: src.headline,
        about: src.about,
        contacts: src.contacts.map((c) => ({ label: c.label, url: c.url })),
        projects: src.projects.map((p) => ({
            title: p.title,
            role: p.role,
            year: p.year,
            image: p.image,
            link: p.link,
            description: p.description,
        })),
        services: src.services.map((s) => ({
            name: s.name,
            detail: s.detail,
            price: s.price,
        })),
        skills: [...src.skills],
    };
}

function normalizeForSubmit(src: PortfolioContentJson): PortfolioContentJson {
    return {
        name: src.name.trim(),
        role: src.role.trim(),
        photo: src.photo.trim(),
        email: src.email.trim(),
        headline: src.headline.trim(),
        about: src.about.trim(),
        contacts: src.contacts.map((c) => ({
            label: c.label.trim(),
            url: c.url.trim(),
        })),
        projects: src.projects.map((p) => ({
            title: p.title.trim(),
            role: p.role.trim(),
            year: p.year.trim(),
            image: p.image.trim(),
            link: p.link.trim(),
            description: p.description.trim(),
        })),
        services: src.services.map((s) => ({
            name: s.name.trim(),
            detail: s.detail.trim(),
            price: s.price.trim(),
        })),
        skills: src.skills.map((s) => s.trim()).filter(Boolean),
    };
}

function validateStructuredContent(
    data: PortfolioContentJson,
): StructuredFieldErrors {
    const err: StructuredFieldErrors = {};

    if (!data.name) err.name = 'Nama pemilik portofolio wajib diisi.';
    else if (data.name.length > 120) err.name = 'Maksimal 120 karakter.';

    if (!data.role) err.role = 'Peran atau profesi wajib diisi.';
    else if (data.role.length > 120) err.role = 'Maksimal 120 karakter.';

    if (data.photo && (data.photo.length > 1000 || !isValidHttpsUrl(data.photo))) {
        err.photo = 'Kosongkan atau gunakan URL https:// yang valid.';
    }

    if (data.email && (data.email.length > 254 || !isValidEmailAddress(data.email))) {
        err.email = 'Kosongkan atau masukkan email yang valid.';
    }

    if (data.headline.length > 300) err.headline = 'Maksimal 300 karakter.';
    if (data.about.length > 2000) err.about = 'Maksimal 2000 karakter.';

    if (data.contacts.length > MAX_CONTACTS) {
        err.contacts = `Maksimal ${MAX_CONTACTS} kontak.`;
    }
    const contactItems: NonNullable<StructuredFieldErrors['contactItems']> = {};
    data.contacts.forEach((c, idx) => {
        const itemErr: { label?: string; url?: string } = {};
        if (!c.label) itemErr.label = 'Label wajib diisi.';
        else if (c.label.length > 50) itemErr.label = 'Maksimal 50 karakter.';
        if (!c.url) itemErr.url = 'URL wajib diisi.';
        else if (c.url.length > 500 || !isValidContactUrl(c.url)) {
            itemErr.url = 'Wajib https:// atau mailto: yang valid.';
        }
        if (Object.keys(itemErr).length > 0) contactItems[idx] = itemErr;
    });
    if (Object.keys(contactItems).length > 0) err.contactItems = contactItems;

    if (data.projects.length > MAX_PROJECTS) {
        err.projects = `Maksimal ${MAX_PROJECTS} proyek.`;
    }
    const projectItems: NonNullable<StructuredFieldErrors['projectItems']> = {};
    data.projects.forEach((p, idx) => {
        const itemErr: NonNullable<
            StructuredFieldErrors['projectItems']
        >[number] = {};
        if (!p.title) itemErr.title = 'Judul proyek wajib diisi.';
        else if (p.title.length > 200) itemErr.title = 'Maksimal 200 karakter.';
        if (p.role.length > 100) itemErr.role = 'Maksimal 100 karakter.';
        if (p.year.length > 20) itemErr.year = 'Maksimal 20 karakter.';
        if (p.image && (p.image.length > 1000 || !isValidHttpsUrl(p.image))) {
            itemErr.image = 'Kosongkan atau gunakan URL https:// yang valid.';
        }
        if (p.link && (p.link.length > 500 || !isValidHttpsUrl(p.link))) {
            itemErr.link = 'Kosongkan atau gunakan URL https:// yang valid.';
        }
        if (p.description.length > 1000) itemErr.description = 'Maksimal 1000 karakter.';
        if (Object.keys(itemErr).length > 0) projectItems[idx] = itemErr;
    });
    if (Object.keys(projectItems).length > 0) err.projectItems = projectItems;

    if (data.services.length > MAX_SERVICES) {
        err.services = `Maksimal ${MAX_SERVICES} layanan.`;
    }
    const serviceItems: NonNullable<StructuredFieldErrors['serviceItems']> = {};
    data.services.forEach((s, idx) => {
        const itemErr: { name?: string; detail?: string; price?: string } = {};
        if (!s.name) itemErr.name = 'Nama layanan wajib diisi.';
        else if (s.name.length > 150) itemErr.name = 'Maksimal 150 karakter.';
        if (s.detail.length > 500) itemErr.detail = 'Maksimal 500 karakter.';
        if (s.price.length > 80) itemErr.price = 'Maksimal 80 karakter.';
        if (Object.keys(itemErr).length > 0) serviceItems[idx] = itemErr;
    });
    if (Object.keys(serviceItems).length > 0) err.serviceItems = serviceItems;

    if (data.skills.length > MAX_SKILLS) {
        err.skills = `Maksimal ${MAX_SKILLS} keahlian.`;
    } else if (data.skills.some((s) => s.length > 80)) {
        err.skills = 'Setiap keahlian maksimal 80 karakter.';
    }

    return err;
}

interface AssetEditFormProps {
    asset: BusinessAssetDTO;
    saving: boolean;
    onSave: (assetId: string, payload: UpdateAssetPayload) => Promise<ActionResult>;
    onClose: () => void;
}

function AssetEditForm({ asset, saving, onSave, onClose }: AssetEditFormProps) {
    const isPortfolio = asset.asset_type === 'portfolio_html';
    const isPitch = asset.asset_type === 'pitch_draft';
    const hasStructured = isPortfolio && Boolean(asset.content_json);

    const [mode, setMode] = useState<EditMode>(hasStructured ? 'structured' : 'raw');
    const [pendingMode, setPendingMode] = useState<EditMode | null>(null);
    const [title, setTitle] = useState(asset.title);
    const [contentBody, setContentBody] = useState(asset.content_body);
    const [structured, setStructured] = useState<PortfolioContentJson | null>(() =>
        asset.content_json ? clonePortfolioContent(asset.content_json) : null,
    );
    const [skillInput, setSkillInput] = useState('');
    const [failedPhotoUrl, setFailedPhotoUrl] = useState<string | null>(null);
    const [errors, setErrors] = useState<{
        title?: string;
        content_body?: string;
        structured?: StructuredFieldErrors;
        submit?: string;
    }>({});
    const [confirmDiscard, setConfirmDiscard] = useState(false);

    const initialStructuredSnapshot = asset.content_json
        ? JSON.stringify(normalizeForSubmit(asset.content_json))
        : '';
    const currentStructuredSnapshot = structured
        ? JSON.stringify(normalizeForSubmit(structured))
        : '';

    const titleChanged = title.trim() !== asset.title.trim();
    const dirtyStructured =
        hasStructured && currentStructuredSnapshot !== initialStructuredSnapshot;
    const dirtyRaw = contentBody !== asset.content_body;
    const dirty =
        titleChanged || (mode === 'structured' ? dirtyStructured : dirtyRaw);

    const clearConfirmations = () => {
        if (confirmDiscard) setConfirmDiscard(false);
        if (pendingMode) setPendingMode(null);
    };

    const handleModeSwitch = (target: EditMode) => {
        if (saving || target === mode) return;
        const leavingDirty = mode === 'structured' ? dirtyStructured : dirtyRaw;
        if (leavingDirty) {
            setPendingMode(target);
            return;
        }
        setErrors({});
        setMode(target);
    };

    const confirmModeSwitch = () => {
        if (!pendingMode) return;
        if (mode === 'structured' && asset.content_json) {
            setStructured(clonePortfolioContent(asset.content_json));
        } else if (mode === 'raw') {
            setContentBody(asset.content_body);
        }
        setErrors({});
        setMode(pendingMode);
        setPendingMode(null);
    };

    const handleCloseAttempt = () => {
        if (saving) return;
        if (dirty && !confirmDiscard) {
            setConfirmDiscard(true);
            return;
        }
        onClose();
    };

    const patchStructured = (patch: Partial<PortfolioContentJson>) => {
        clearConfirmations();
        setStructured((prev) => (prev ? { ...prev, ...patch } : prev));
    };

    const updateContact = (idx: number, patch: Partial<PortfolioContact>) => {
        if (!structured) return;
        setErrors((prev) => ({
            ...prev,
            structured: prev.structured
                ? { ...prev.structured, contacts: undefined, contactItems: undefined }
                : undefined,
        }));
        patchStructured({
            contacts: structured.contacts.map((c, i) =>
                i === idx ? { ...c, ...patch } : c,
            ),
        });
    };

    const updateProject = (idx: number, patch: Partial<PortfolioProject>) => {
        if (!structured) return;
        setErrors((prev) => ({
            ...prev,
            structured: prev.structured
                ? { ...prev.structured, projects: undefined, projectItems: undefined }
                : undefined,
        }));
        patchStructured({
            projects: structured.projects.map((p, i) =>
                i === idx ? { ...p, ...patch } : p,
            ),
        });
    };

    const updateService = (idx: number, patch: Partial<PortfolioService>) => {
        if (!structured) return;
        setErrors((prev) => ({
            ...prev,
            structured: prev.structured
                ? { ...prev.structured, services: undefined, serviceItems: undefined }
                : undefined,
        }));
        patchStructured({
            services: structured.services.map((s, i) =>
                i === idx ? { ...s, ...patch } : s,
            ),
        });
    };

    const handleAddSkill = () => {
        if (!structured || saving) return;
        const clean = skillInput.trim();
        if (!clean) return;
        if (structured.skills.length >= MAX_SKILLS) {
            setErrors((prev) => ({
                ...prev,
                structured: {
                    ...prev.structured,
                    skills: `Maksimal ${MAX_SKILLS} keahlian.`,
                },
            }));
            return;
        }
        if (clean.length > 80) {
            setErrors((prev) => ({
                ...prev,
                structured: {
                    ...prev.structured,
                    skills: 'Setiap keahlian maksimal 80 karakter.',
                },
            }));
            return;
        }
        setErrors((prev) => ({
            ...prev,
            structured: prev.structured
                ? { ...prev.structured, skills: undefined }
                : undefined,
        }));
        patchStructured({ skills: [...structured.skills, clean] });
        setSkillInput('');
    };

    const handleSkillKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            handleAddSkill();
        }
    };

    const handleSubmit = async () => {
        const trimmedTitle = title.trim();
        const nextErrors: typeof errors = {};

        if (trimmedTitle.length < 3) {
            nextErrors.title = 'Judul minimal 3 karakter.';
        }

        const payload: UpdateAssetPayload = {};
        if (titleChanged) payload.title = trimmedTitle;

        if (mode === 'structured' && structured) {
            const normalized = normalizeForSubmit(structured);
            const sErr = validateStructuredContent(normalized);
            if (Object.keys(sErr).length > 0) {
                nextErrors.structured = sErr;
            } else if (dirtyStructured) {
                payload.content_json = normalized;
            }
        } else {
            if (contentBody.trim().length < 10) {
                nextErrors.content_body = 'Isi aset minimal 10 karakter.';
            } else if (dirtyRaw) {
                payload.content_body = contentBody;
            }
        }

        setErrors(nextErrors);
        if (Object.keys(nextErrors).length > 0) return;

        if (Object.keys(payload).length === 0) {
            onClose();
            return;
        }

        const res = await onSave(asset.id, payload);
        if (res.ok) {
            onClose();
        } else {
            setErrors({ submit: res.message });
        }
    };

    const sErr = errors.structured;
    const cleanPhotoUrl = structured?.photo.trim() ?? '';
    const showPhotoPreview =
        isValidHttpsUrl(cleanPhotoUrl) && failedPhotoUrl !== cleanPhotoUrl;

    return (
        <Modal
            open
            size="lg"
            tone={isPortfolio ? 'blue' : 'yellow'}
            title={`Edit ${ASSET_TYPE_LABELS[asset.asset_type]} (v${asset.version_number})`}
            onClose={handleCloseAttempt}
            footer={
                confirmDiscard ? (
                    <div className="flex w-full flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-slate-900 bg-[#FFF7CC] px-3 py-2">
                        <p className="text-xs font-extrabold text-slate-950">
                            Buang perubahan yang belum disimpan?
                        </p>
                        <div className="flex gap-2">
                            <Button onClick={() => setConfirmDiscard(false)}>
                                Tetap Edit
                            </Button>
                            <Button variant="primary" onClick={onClose}>
                                Buang Perubahan
                            </Button>
                        </div>
                    </div>
                ) : (
                    <>
                        <Button disabled={saving} onClick={handleCloseAttempt}>
                            Batal
                        </Button>
                        <Button variant="primary" loading={saving} onClick={handleSubmit}>
                            Simpan Perubahan
                        </Button>
                    </>
                )
            }
        >
            <div className="space-y-4">
                {(asset.status === 'revision_requested' ||
                    asset.status === 'rejected') && (
                    <p className="rounded-lg border-2 border-slate-900 bg-[#FFF7CC] px-3 py-2 text-xs font-bold text-slate-900">
                        Menyimpan perubahan pada status ini akan mengembalikan status aset
                        ke <strong>Draf</strong> sehingga siap diajukan ulang.
                    </p>
                )}

                {errors.submit && (
                    <p
                        role="alert"
                        className="rounded-lg border-2 border-slate-900 bg-[#FF2D20] px-3 py-2 text-xs font-bold text-white"
                    >
                        {errors.submit}
                    </p>
                )}

                {hasStructured && (
                    <div className="space-y-2">
                        <div
                            role="tablist"
                            aria-label="Mode edit portofolio"
                            className="flex flex-wrap gap-2"
                        >
                            <button
                                type="button"
                                role="tab"
                                aria-selected={mode === 'structured'}
                                disabled={saving}
                                onClick={() => handleModeSwitch('structured')}
                                className={cn(
                                    'cursor-pointer rounded-lg border-2 border-slate-900 px-3 py-1.5 text-xs font-extrabold transition-all',
                                    mode === 'structured'
                                        ? 'bg-[#FFD600] text-slate-950 shadow-[2px_2px_0px_#0f172a]'
                                        : 'bg-white text-slate-700 hover:bg-[#FFF7CC]',
                                )}
                            >
                                Edit per Kolom
                            </button>
                            <button
                                type="button"
                                role="tab"
                                aria-selected={mode === 'raw'}
                                disabled={saving}
                                onClick={() => handleModeSwitch('raw')}
                                className={cn(
                                    'cursor-pointer rounded-lg border-2 border-slate-900 px-3 py-1.5 text-xs font-extrabold transition-all',
                                    mode === 'raw'
                                        ? 'bg-[#0A84FF] text-white shadow-[2px_2px_0px_#0f172a]'
                                        : 'bg-white text-slate-700 hover:bg-blue-50',
                                )}
                            >
                                Kode HTML Mentah
                            </button>
                        </div>

                        {pendingMode && (
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border-2 border-slate-900 bg-[#FFF7CC] px-3 py-2 text-xs font-bold text-slate-900">
                                <span>
                                    Perubahan di tab ini belum disimpan. Pindah dan reset tab ini?
                                </span>
                                <div className="flex gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setPendingMode(null)}
                                        className="cursor-pointer rounded-md border-2 border-slate-900 bg-white px-2 py-0.5 text-[11px] font-bold"
                                    >
                                        Batal
                                    </button>
                                    <button
                                        type="button"
                                        onClick={confirmModeSwitch}
                                        className="cursor-pointer rounded-md border-2 border-slate-900 bg-slate-950 px-2 py-0.5 text-[11px] font-bold text-white"
                                    >
                                        Pindah &amp; Reset
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {isPortfolio && !hasStructured && (
                    <p className="rounded-lg border-2 border-slate-900 bg-[#FAF6EE] px-3 py-2 text-xs text-slate-800">
                        Portofolio versi lama ini belum memiliki data terstruktur. Kamu masih
                        bisa mengedit HTML mentah di bawah, atau gunakan{' '}
                        <strong>Revisi dengan AI</strong> agar otomatis dikonversi ke mode{' '}
                        <strong>Edit per Kolom</strong>.
                    </p>
                )}

                <Input
                    label={isPitch ? 'Subjek Default Email' : 'Judul Aset'}
                    value={title}
                    onChange={(e) => {
                        setTitle(e.target.value);
                        clearConfirmations();
                    }}
                    error={errors.title}
                    hint="Minimal 3 karakter."
                />

                {mode === 'structured' && structured ? (
                    <div className="max-h-[55vh] space-y-4 overflow-y-auto pr-1">
                        <p className="rounded-lg border-2 border-slate-900 bg-blue-50 px-3 py-2 text-xs font-semibold text-slate-900">
                            Saat disimpan, kode HTML portofolio dan hash persetujuan dirender
                            ulang otomatis oleh server dari kolom-kolom berikut.
                        </p>

                        {/* Identitas & Hero */}
                        <section className={SECTION_CLASS}>
                            <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-950">
                                Identitas &amp; Bagian Utama
                            </h3>
                            <div className="grid gap-3 sm:grid-cols-2">
                                <div>
                                    <label
                                        htmlFor="pf-name"
                                        className="mb-1 block text-xs font-bold text-slate-900"
                                    >
                                        Nama Pemilik *
                                    </label>
                                    <input
                                        id="pf-name"
                                        type="text"
                                        maxLength={120}
                                        disabled={saving}
                                        value={structured.name}
                                        onChange={(e) => patchStructured({ name: e.target.value })}
                                        className={cn(FIELD_CLASS, sErr?.name && 'border-red-600')}
                                    />
                                    {sErr?.name && (
                                        <p className="mt-0.5 text-[11px] font-bold text-red-700">
                                            {sErr.name}
                                        </p>
                                    )}
                                </div>

                                <div>
                                    <label
                                        htmlFor="pf-role"
                                        className="mb-1 block text-xs font-bold text-slate-900"
                                    >
                                        Peran / Profesi *
                                    </label>
                                    <input
                                        id="pf-role"
                                        type="text"
                                        maxLength={120}
                                        disabled={saving}
                                        value={structured.role}
                                        onChange={(e) => patchStructured({ role: e.target.value })}
                                        className={cn(FIELD_CLASS, sErr?.role && 'border-red-600')}
                                    />
                                    {sErr?.role && (
                                        <p className="mt-0.5 text-[11px] font-bold text-red-700">
                                            {sErr.role}
                                        </p>
                                    )}
                                </div>
                            </div>

                            <div>
                                <label
                                    htmlFor="pf-headline"
                                    className="mb-1 block text-xs font-bold text-slate-900"
                                >
                                    Headline Singkat
                                </label>
                                <input
                                    id="pf-headline"
                                    type="text"
                                    maxLength={300}
                                    disabled={saving}
                                    value={structured.headline}
                                    onChange={(e) => patchStructured({ headline: e.target.value })}
                                    className={cn(FIELD_CLASS, sErr?.headline && 'border-red-600')}
                                />
                                {sErr?.headline && (
                                    <p className="mt-0.5 text-[11px] font-bold text-red-700">
                                        {sErr.headline}
                                    </p>
                                )}
                            </div>

                            <div className="grid gap-3 sm:grid-cols-2">
                                <div>
                                    <label
                                        htmlFor="pf-email"
                                        className="mb-1 block text-xs font-bold text-slate-900"
                                    >
                                        Email Publik (Form Kontak)
                                    </label>
                                    <input
                                        id="pf-email"
                                        type="email"
                                        maxLength={254}
                                        disabled={saving}
                                        value={structured.email}
                                        onChange={(e) => patchStructured({ email: e.target.value })}
                                        placeholder="nama@domain.com"
                                        className={cn(FIELD_CLASS, sErr?.email && 'border-red-600')}
                                    />
                                    {sErr?.email && (
                                        <p className="mt-0.5 text-[11px] font-bold text-red-700">
                                            {sErr.email}
                                        </p>
                                    )}
                                </div>

                                <div>
                                    <label
                                        htmlFor="pf-photo"
                                        className="mb-1 block text-xs font-bold text-slate-900"
                                    >
                                        URL Foto Profil (HTTPS)
                                    </label>
                                    <div className="flex items-start gap-2">
                                        <input
                                            id="pf-photo"
                                            type="url"
                                            maxLength={1000}
                                            disabled={saving}
                                            value={structured.photo}
                                            onChange={(e) => {
                                                setFailedPhotoUrl(null);
                                                patchStructured({ photo: e.target.value });
                                            }}
                                            placeholder="https://... (kosongkan tanpa foto)"
                                            className={cn(
                                                FIELD_CLASS,
                                                sErr?.photo && 'border-red-600',
                                            )}
                                        />
                                        {showPhotoPreview && (
                                            <img
                                                src={cleanPhotoUrl}
                                                alt="Pratinjau foto"
                                                referrerPolicy="no-referrer"
                                                onError={() => setFailedPhotoUrl(cleanPhotoUrl)}
                                                className="h-9 w-9 shrink-0 rounded-full border-2 border-slate-900 object-cover"
                                            />
                                        )}
                                    </div>
                                    {sErr?.photo && (
                                        <p className="mt-0.5 text-[11px] font-bold text-red-700">
                                            {sErr.photo}
                                        </p>
                                    )}
                                </div>
                            </div>

                            <div>
                                <label
                                    htmlFor="pf-about"
                                    className="mb-1 block text-xs font-bold text-slate-900"
                                >
                                    Tentang Saya
                                </label>
                                <textarea
                                    id="pf-about"
                                    rows={3}
                                    maxLength={2000}
                                    disabled={saving}
                                    value={structured.about}
                                    onChange={(e) => patchStructured({ about: e.target.value })}
                                    className={cn(FIELD_CLASS, sErr?.about && 'border-red-600')}
                                />
                                {sErr?.about && (
                                    <p className="mt-0.5 text-[11px] font-bold text-red-700">
                                        {sErr.about}
                                    </p>
                                )}
                            </div>
                        </section>

                        {/* Skills */}
                        <section className={SECTION_CLASS}>
                            <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-950">
                                Keahlian ({structured.skills.length}/{MAX_SKILLS})
                            </h3>
                            <div className="flex gap-2">
                                <input
                                    type="text"
                                    maxLength={80}
                                    disabled={saving || structured.skills.length >= MAX_SKILLS}
                                    value={skillInput}
                                    onChange={(e) => setSkillInput(e.target.value)}
                                    onKeyDown={handleSkillKeyDown}
                                    placeholder="Ketik keahlian lalu tekan Enter"
                                    className={FIELD_CLASS}
                                />
                                <Button
                                    type="button"
                                    disabled={
                                        saving ||
                                        !skillInput.trim() ||
                                        structured.skills.length >= MAX_SKILLS
                                    }
                                    onClick={handleAddSkill}
                                >
                                    Tambah
                                </Button>
                            </div>
                            {sErr?.skills && (
                                <p className="text-[11px] font-bold text-red-700">
                                    {sErr.skills}
                                </p>
                            )}
                            {structured.skills.length > 0 && (
                                <div className="flex flex-wrap gap-1.5">
                                    {structured.skills.map((skill, idx) => (
                                        <span
                                            key={`${skill}-${idx}`}
                                            className="inline-flex items-center gap-1.5 rounded-full border-2 border-slate-900 bg-white px-2.5 py-0.5 text-xs font-bold text-slate-950"
                                        >
                                            {skill}
                                            <button
                                                type="button"
                                                aria-label={`Hapus ${skill}`}
                                                disabled={saving}
                                                onClick={() =>
                                                    patchStructured({
                                                        skills: structured.skills.filter(
                                                            (_, i) => i !== idx,
                                                        ),
                                                    })
                                                }
                                                className="cursor-pointer text-red-700 hover:text-red-900"
                                            >
                                                ×
                                            </button>
                                        </span>
                                    ))}
                                </div>
                            )}
                        </section>

                        {/* Layanan */}
                        <section className={SECTION_CLASS}>
                            <div className="flex items-center justify-between gap-2">
                                <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-950">
                                    Layanan ({structured.services.length}/{MAX_SERVICES})
                                </h3>
                                <button
                                    type="button"
                                    disabled={saving || structured.services.length >= MAX_SERVICES}
                                    onClick={() =>
                                        patchStructured({
                                            services: [
                                                ...structured.services,
                                                { name: '', detail: '', price: '' },
                                            ],
                                        })
                                    }
                                    className="cursor-pointer rounded-full border-2 border-dashed border-slate-600 bg-white px-2.5 py-0.5 text-[11px] font-bold hover:border-slate-900 hover:bg-[#FFF7CC] disabled:opacity-60"
                                >
                                    + Tambah Layanan
                                </button>
                            </div>
                            {sErr?.services && (
                                <p className="text-[11px] font-bold text-red-700">
                                    {sErr.services}
                                </p>
                            )}
                            {structured.services.map((svc, idx) => {
                                const itemErr = sErr?.serviceItems?.[idx];
                                return (
                                    <div
                                        key={`svc-${idx}`}
                                        className="space-y-2 rounded-lg border-2 border-slate-900 bg-white p-3"
                                    >
                                        <div className="flex items-center justify-between">
                                            <span className="text-[11px] font-bold text-slate-600">
                                                Layanan #{idx + 1}
                                            </span>
                                            <button
                                                type="button"
                                                disabled={saving}
                                                onClick={() =>
                                                    patchStructured({
                                                        services: structured.services.filter(
                                                            (_, i) => i !== idx,
                                                        ),
                                                    })
                                                }
                                                className="cursor-pointer text-[11px] font-bold text-red-700 hover:underline"
                                            >
                                                Hapus
                                            </button>
                                        </div>
                                        <div className="grid gap-2 sm:grid-cols-2">
                                            <div>
                                                <input
                                                    type="text"
                                                    maxLength={150}
                                                    disabled={saving}
                                                    value={svc.name}
                                                    onChange={(e) =>
                                                        updateService(idx, { name: e.target.value })
                                                    }
                                                    placeholder="Nama layanan *"
                                                    className={cn(
                                                        FIELD_CLASS,
                                                        itemErr?.name && 'border-red-600',
                                                    )}
                                                />
                                                {itemErr?.name && (
                                                    <p className="mt-0.5 text-[11px] font-bold text-red-700">
                                                        {itemErr.name}
                                                    </p>
                                                )}
                                            </div>
                                            <input
                                                type="text"
                                                maxLength={80}
                                                disabled={saving}
                                                value={svc.price}
                                                onChange={(e) =>
                                                    updateService(idx, { price: e.target.value })
                                                }
                                                placeholder="Harga (mis. Rp500.000)"
                                                className={FIELD_CLASS}
                                            />
                                        </div>
                                        <input
                                            type="text"
                                            maxLength={500}
                                            disabled={saving}
                                            value={svc.detail}
                                            onChange={(e) =>
                                                updateService(idx, { detail: e.target.value })
                                            }
                                            placeholder="Rincian singkat (mis. 1 halaman, 2x revisi)"
                                            className={FIELD_CLASS}
                                        />
                                    </div>
                                );
                            })}
                        </section>

                        {/* Proyek */}
                        <section className={SECTION_CLASS}>
                            <div className="flex items-center justify-between gap-2">
                                <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-950">
                                    Karya / Proyek ({structured.projects.length}/{MAX_PROJECTS})
                                </h3>
                                <button
                                    type="button"
                                    disabled={saving || structured.projects.length >= MAX_PROJECTS}
                                    onClick={() =>
                                        patchStructured({
                                            projects: [
                                                ...structured.projects,
                                                {
                                                    title: '',
                                                    role: '',
                                                    year: '',
                                                    image: '',
                                                    link: '',
                                                    description: '',
                                                },
                                            ],
                                        })
                                    }
                                    className="cursor-pointer rounded-full border-2 border-dashed border-slate-600 bg-white px-2.5 py-0.5 text-[11px] font-bold hover:border-slate-900 hover:bg-[#FFF7CC] disabled:opacity-60"
                                >
                                    + Tambah Proyek
                                </button>
                            </div>
                            {sErr?.projects && (
                                <p className="text-[11px] font-bold text-red-700">
                                    {sErr.projects}
                                </p>
                            )}
                            {structured.projects.map((proj, idx) => {
                                const itemErr = sErr?.projectItems?.[idx];
                                return (
                                    <div
                                        key={`proj-${idx}`}
                                        className="space-y-2 rounded-lg border-2 border-slate-900 bg-white p-3"
                                    >
                                        <div className="flex items-center justify-between">
                                            <span className="text-[11px] font-bold text-slate-600">
                                                Proyek #{idx + 1}
                                            </span>
                                            <button
                                                type="button"
                                                disabled={saving}
                                                onClick={() =>
                                                    patchStructured({
                                                        projects: structured.projects.filter(
                                                            (_, i) => i !== idx,
                                                        ),
                                                    })
                                                }
                                                className="cursor-pointer text-[11px] font-bold text-red-700 hover:underline"
                                            >
                                                Hapus
                                            </button>
                                        </div>
                                        <div>
                                            <input
                                                type="text"
                                                maxLength={200}
                                                disabled={saving}
                                                value={proj.title}
                                                onChange={(e) =>
                                                    updateProject(idx, { title: e.target.value })
                                                }
                                                placeholder="Judul proyek *"
                                                className={cn(
                                                    FIELD_CLASS,
                                                    itemErr?.title && 'border-red-600',
                                                )}
                                            />
                                            {itemErr?.title && (
                                                <p className="mt-0.5 text-[11px] font-bold text-red-700">
                                                    {itemErr.title}
                                                </p>
                                            )}
                                        </div>
                                        <div className="grid gap-2 sm:grid-cols-2">
                                            <input
                                                type="text"
                                                maxLength={100}
                                                disabled={saving}
                                                value={proj.role}
                                                onChange={(e) =>
                                                    updateProject(idx, { role: e.target.value })
                                                }
                                                placeholder="Peran (mis. Desainer UI)"
                                                className={FIELD_CLASS}
                                            />
                                            <input
                                                type="text"
                                                maxLength={20}
                                                disabled={saving}
                                                value={proj.year}
                                                onChange={(e) =>
                                                    updateProject(idx, { year: e.target.value })
                                                }
                                                placeholder="Tahun (mis. 2026)"
                                                className={FIELD_CLASS}
                                            />
                                        </div>
                                        <textarea
                                            rows={2}
                                            maxLength={1000}
                                            disabled={saving}
                                            value={proj.description}
                                            onChange={(e) =>
                                                updateProject(idx, { description: e.target.value })
                                            }
                                            placeholder="Deskripsi singkat proyek"
                                            className={FIELD_CLASS}
                                        />
                                        <div className="grid gap-2 sm:grid-cols-2">
                                            <div>
                                                <input
                                                    type="url"
                                                    maxLength={1000}
                                                    disabled={saving}
                                                    value={proj.image}
                                                    onChange={(e) =>
                                                        updateProject(idx, { image: e.target.value })
                                                    }
                                                    placeholder="URL gambar (https://...)"
                                                    className={cn(
                                                        FIELD_CLASS,
                                                        itemErr?.image && 'border-red-600',
                                                    )}
                                                />
                                                {itemErr?.image && (
                                                    <p className="mt-0.5 text-[11px] font-bold text-red-700">
                                                        {itemErr.image}
                                                    </p>
                                                )}
                                            </div>
                                            <div>
                                                <input
                                                    type="url"
                                                    maxLength={500}
                                                    disabled={saving}
                                                    value={proj.link}
                                                    onChange={(e) =>
                                                        updateProject(idx, { link: e.target.value })
                                                    }
                                                    placeholder="Tautan proyek (https://...)"
                                                    className={cn(
                                                        FIELD_CLASS,
                                                        itemErr?.link && 'border-red-600',
                                                    )}
                                                />
                                                {itemErr?.link && (
                                                    <p className="mt-0.5 text-[11px] font-bold text-red-700">
                                                        {itemErr.link}
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </section>

                        {/* Kontak */}
                        <section className={SECTION_CLASS}>
                            <div className="flex items-center justify-between gap-2">
                                <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-950">
                                    Kontak Footer ({structured.contacts.length}/{MAX_CONTACTS})
                                </h3>
                                <button
                                    type="button"
                                    disabled={saving || structured.contacts.length >= MAX_CONTACTS}
                                    onClick={() =>
                                        patchStructured({
                                            contacts: [
                                                ...structured.contacts,
                                                { label: '', url: '' },
                                            ],
                                        })
                                    }
                                    className="cursor-pointer rounded-full border-2 border-dashed border-slate-600 bg-white px-2.5 py-0.5 text-[11px] font-bold hover:border-slate-900 hover:bg-[#FFF7CC] disabled:opacity-60"
                                >
                                    + Tambah Kontak
                                </button>
                            </div>
                            {sErr?.contacts && (
                                <p className="text-[11px] font-bold text-red-700">
                                    {sErr.contacts}
                                </p>
                            )}
                            {structured.contacts.map((c, idx) => {
                                const itemErr = sErr?.contactItems?.[idx];
                                return (
                                    <div
                                        key={`ct-${idx}`}
                                        className="grid gap-2 rounded-lg border-2 border-slate-900 bg-white p-3 sm:grid-cols-[150px_1fr_auto] sm:items-start"
                                    >
                                        <div>
                                            <input
                                                type="text"
                                                maxLength={50}
                                                disabled={saving}
                                                value={c.label}
                                                onChange={(e) =>
                                                    updateContact(idx, { label: e.target.value })
                                                }
                                                placeholder="Label *"
                                                className={cn(
                                                    FIELD_CLASS,
                                                    itemErr?.label && 'border-red-600',
                                                )}
                                            />
                                            {itemErr?.label && (
                                                <p className="mt-0.5 text-[11px] font-bold text-red-700">
                                                    {itemErr.label}
                                                </p>
                                            )}
                                        </div>
                                        <div>
                                            <input
                                                type="text"
                                                maxLength={500}
                                                disabled={saving}
                                                value={c.url}
                                                onChange={(e) =>
                                                    updateContact(idx, { url: e.target.value })
                                                }
                                                placeholder="https://... atau mailto:..."
                                                className={cn(
                                                    FIELD_CLASS,
                                                    itemErr?.url && 'border-red-600',
                                                )}
                                            />
                                            {itemErr?.url && (
                                                <p className="mt-0.5 text-[11px] font-bold text-red-700">
                                                    {itemErr.url}
                                                </p>
                                            )}
                                        </div>
                                        <button
                                            type="button"
                                            disabled={saving}
                                            onClick={() =>
                                                patchStructured({
                                                    contacts: structured.contacts.filter(
                                                        (_, i) => i !== idx,
                                                    ),
                                                })
                                            }
                                            className="cursor-pointer rounded-md border-2 border-slate-900 bg-white px-2.5 py-2 text-[11px] font-bold text-red-700 hover:bg-red-50"
                                        >
                                            Hapus
                                        </button>
                                    </div>
                                );
                            })}
                        </section>
                    </div>
                ) : (
                    <div>
                        {hasStructured && (
                            <p className="mb-2 rounded-lg border-2 border-slate-900 bg-[#FFF7CC] px-3 py-2 text-xs font-bold text-slate-900">
                                Mengedit HTML mentah langsung tidak memperbarui data kolom
                                terstruktur. Gunakan tab <strong>Edit per Kolom</strong> agar
                                isi portofolio tetap sinkron dengan template.
                            </p>
                        )}
                        <div className="mb-1.5 flex items-center justify-between gap-2">
                            <label
                                htmlFor={`asset-content-${asset.id}`}
                                className="text-xs font-bold text-slate-950"
                            >
                                {isPortfolio
                                    ? 'Kode HTML Portofolio'
                                    : isPitch
                                        ? 'Isi Pesan Pitch'
                                        : 'Naskah Proposal (Markdown Ringan)'}
                            </label>
                            <span className="font-mono text-[11px] text-slate-600">
                                {contentBody.trim().length} karakter
                            </span>
                        </div>
                        <textarea
                            id={`asset-content-${asset.id}`}
                            rows={isPortfolio ? 14 : 10}
                            value={contentBody}
                            disabled={saving}
                            onChange={(e) => {
                                setContentBody(e.target.value);
                                clearConfirmations();
                            }}
                            className={cn(
                                'w-full rounded-lg border-2 border-slate-900 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-950 focus:outline-none focus:ring-2 focus:ring-[#0A84FF] disabled:opacity-60',
                                isPortfolio && 'font-mono text-xs',
                            )}
                        />
                        {errors.content_body ? (
                            <p className="mt-1 text-xs font-bold text-[#FF2D20]">
                                {errors.content_body}
                            </p>
                        ) : (
                            <p className="mt-1 text-xs text-slate-600">
                                {isPortfolio
                                    ? 'Mendukung dokumen HTML utuh maupun potongan HTML. Minimal 10 karakter.'
                                    : asset.asset_type === 'proposal_pdf'
                                        ? 'Mendukung heading (#, ##, ###), bullet (- atau *), dan teks tebal (**teks**). Minimal 10 karakter.'
                                        : 'Email penerima diisi saat kamu mengajukan kirim email. Minimal 10 karakter.'}
                            </p>
                        )}
                    </div>
                )}
            </div>
        </Modal>
    );
}

interface AssetEditModalProps {
    asset: BusinessAssetDTO | null;
    saving: boolean;
    onSave: (assetId: string, payload: UpdateAssetPayload) => Promise<ActionResult>;
    onClose: () => void;
}

export default function AssetEditModal({
    asset,
    saving,
    onSave,
    onClose,
}: AssetEditModalProps) {
    if (!asset) return null;

    return (
        <AssetEditForm
            key={`${asset.id}:${asset.version_number}:${asset.updated_at}`}
            asset={asset}
            saving={saving}
            onSave={onSave}
            onClose={onClose}
        />
    );
}