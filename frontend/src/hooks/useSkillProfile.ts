import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/useAuth';
import { EMPTY_PROFILE } from '../data/skillProfileData';
import { getCompleteness, skillService, validateProfile } from '../services/skillService';
import type { ActionResult, SkillAnalysis, SkillProfile } from '../types/skill';

/** Seluruh logika halaman Skill Profile: muat, edit draf, simpan, analisis. */
export function useSkillProfile() {
  const { user } = useAuth();
  const userId = user?.id ?? 'guest';
  const isDemo = !!user?.isDemo;

  const [loading, setLoading] = useState(true);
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
    skillService.load(userId, isDemo).then(({ profile, analysis: a }) => {
      if (!alive) return;
      setSaved(profile);
      setDraft(profile);
      setAnalysis(a);
      setAnalyzedFrom(a ? JSON.stringify(profile) : null);
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [userId, isDemo]);

  const update = useCallback((patch: Partial<SkillProfile>) => setDraft((d) => ({ ...d, ...patch })), []);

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