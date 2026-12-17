import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/useAuth';
import { EMPTY_PROFILE } from '../data/skillProfileData';
import { getCompleteness, skillService, validateProfile } from '../services/skillService';
import type { ActionResult, SkillAnalysis, SkillProfile } from '../types/skill';

const draftKeyFor = (userId: string) => `sb_skill_draft_${userId}`;

function readDraft(userId: string): SkillProfile | null {
  try {
    const raw = localStorage.getItem(draftKeyFor(userId));
    if (!raw) return null;
    const draft = JSON.parse(raw) as SkillProfile;
    if (
      !Array.isArray(draft.skills) ||
      typeof draft.level !== 'string' ||
      typeof draft.projects !== 'string' ||
      typeof draft.interest !== 'string' ||
      !Number.isFinite(draft.hoursPerWeek) ||
      !Number.isFinite(draft.incomeTarget)
    ) return null;
    return draft;
  } catch {
    return null;
  }
}

/** Seluruh logika halaman Skill Profile: muat, edit draf, simpan, analisis. */
export function useSkillProfile() {
  const { user } = useAuth();
  const userId = user?.id ?? 'guest';
  const isDemo = !!user?.isDemo;

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [saved, setSaved] = useState<SkillProfile>(EMPTY_PROFILE);
  const [draft, setDraft] = useState<SkillProfile>(EMPTY_PROFILE);
  const [analysis, setAnalysis] = useState<SkillAnalysis | null>(null);
  const [analyzedFrom, setAnalyzedFrom] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savingAnalysis, setSavingAnalysis] = useState(false);
  const [showErrors, setShowErrors] = useState(false);

  useEffect(() => {
    let alive = true;
    skillService
      .load(userId, isDemo)
      .then(({ profile, analysis: a }) => {
        if (!alive) return;
        const draft = readDraft(userId) ?? profile;
        setSaved(profile);
        setDraft(draft);
        setAnalysis(a);
        setAnalyzedFrom(a ? JSON.stringify(profile) : null);
        setLoadError(false);
        setLoading(false);
      })
      .catch(() => {
        if (!alive) return;
        setLoadError(true);
        setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [userId, isDemo, attempt]);

  const update = useCallback((patch: Partial<SkillProfile>) => {
    setDraft((current) => {
      const next = { ...current, ...patch };
      try {
        localStorage.setItem(draftKeyFor(userId), JSON.stringify(next));
      } catch {
        // Draf tetap dapat diedit jika penyimpanan browser tidak tersedia.
      }
      return next;
    });
  }, [userId]);

  const clearDraft = () => {
    try {
      localStorage.removeItem(draftKeyFor(userId));
    } catch {
      // Draf tersimpan tidak wajib tersedia untuk menyelesaikan aksi saat ini.
    }
  };

  const reload = () => {
    setLoading(true);
    setLoadError(false);
    setAttempt((current) => current + 1);
  };

  const errors = validateProfile(draft);
  const hasErrors = Object.keys(errors).length > 0;
  const draftKey = JSON.stringify(draft);
  const dirty = draftKey !== JSON.stringify(saved);
  const stale = !!analysis && analyzedFrom !== null && draftKey !== analyzedFrom;

  const saveProfile = async (): Promise<ActionResult> => {
    setShowErrors(true);
    if (hasErrors) return { ok: false, message: 'Lengkapi dulu bagian yang ditandai merah.' };
    setSaving(true);
    try {
      await skillService.saveProfile(userId, draft);
      setSaved(draft);
      clearDraft();
      return { ok: true, message: 'Profil tersimpan.' };
    } catch {
      return { ok: false, message: 'Gagal menyimpan profil. Coba lagi.' };
    } finally {
      setSaving(false);
    }
  };

  const runAnalysis = async (): Promise<ActionResult> => {
    setShowErrors(true);
    if (hasErrors) return { ok: false, message: 'Lengkapi dulu bagian yang ditandai merah.' };
    setAnalyzing(true);
    try {
      await skillService.saveProfile(userId, draft); // agen membaca profil yang tersimpan
      setSaved(draft);
      clearDraft();
      const result = await skillService.analyze(draft, analysis);
      setAnalysis(result);
      setAnalyzedFrom(JSON.stringify(draft));
      return { ok: true, message: 'Analisis selesai. Periksa hasilnya, lalu simpan.' };
    } catch {
      return { ok: false, message: 'Analisis gagal. Coba lagi sebentar lagi.' };
    } finally {
      setAnalyzing(false);
    }
  };

  const saveAnalysis = async (): Promise<ActionResult> => {
    if (!analysis) return { ok: false, message: 'Belum ada analisis untuk disimpan.' };
    setSavingAnalysis(true);
    try {
      const result = await skillService.saveAnalysis(userId, analysis);
      setAnalysis(result);
      return { ok: true, message: `Analisis disimpan (v${result.version}).` };
    } catch {
      return { ok: false, message: 'Gagal menyimpan analisis. Coba lagi.' };
    } finally {
      setSavingAnalysis(false);
    }
  };

  return {
    loading,
    loadError,
    reload,
    draft,
    update,
    errors: showErrors ? errors : {},
    completeness: getCompleteness(draft),
    dirty,
    stale,
    analysis,
    analyzing,
    saving,
    savingAnalysis,
    saveProfile,
    runAnalysis,
    saveAnalysis,
  };
}