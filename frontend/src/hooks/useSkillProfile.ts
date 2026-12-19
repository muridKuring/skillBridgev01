import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '../services/api';
import {
  EMPTY_SKILL_PROFILE,
  getCompleteness,
  isAnalysisStale,
  mapProfileToDraft,
  serializeSkillDraft,
  skillService,
  validateProfile,
} from '../services/skillService';
import type {
  ActionResult,
  SkillAnalysis,
  SkillProfileDraft,
  SkillProfileRecord,
  UserSkillRecord,
} from '../types/skill';

const WORKFLOW_PROGRESS_STEPS = [
  'AI Agent sedang membaca Profil Skill Anda…',
  'Menganalisis kekuatan, irisan keahlian, dan area pengembangan…',
  'Meriset kebutuhan pasar dan peluang layanan di Indonesia…',
  'Menyusun 3–5 ide peluang layanan beserta asumsi dan tingkat keyakinan…',
] as const;

export function useSkillProfile() {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const [profileRecord, setProfileRecord] = useState<SkillProfileRecord | null>(null);
  const [savedSkills, setSavedSkills] = useState<UserSkillRecord[]>([]);
  const [savedDraft, setSavedDraft] = useState<SkillProfileDraft>(EMPTY_SKILL_PROFILE);
  const [draft, setDraft] = useState<SkillProfileDraft>(EMPTY_SKILL_PROFILE);

  const [analysis, setAnalysis] = useState<SkillAnalysis | null>(null);
  const [opportunitiesCount, setOpportunitiesCount] = useState(0);

  const [saving, setSaving] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  const [goalNote, setGoalNote] = useState('');

  useEffect(() => {
    let alive = true;
    skillService
      .load()
      .then((res) => {
        if (!alive) return;
        setProfileRecord(res.profileRecord);
        setSavedSkills(res.skills);
        setSavedDraft(res.draft);
        setDraft(res.draft);
        setAnalysis(res.analysis);
        setOpportunitiesCount(res.opportunitiesCount);
        setLoadError(null);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!alive) return;
        const msg =
          err instanceof ApiError
            ? err.message
            : 'Profil belum bisa dimuat. Periksa koneksi lalu coba lagi.';
        setLoadError(msg);
        setLoading(false);
      });

    return () => {
      alive = false;
    };
  }, [attempt]);

  useEffect(() => {
    if (!analyzing) return;
    let index = 0;
    const timer = window.setInterval(() => {
      index = Math.min(index + 1, WORKFLOW_PROGRESS_STEPS.length - 1);
      setProgressText(WORKFLOW_PROGRESS_STEPS[index]);
    }, 5500);

    return () => window.clearInterval(timer);
  }, [analyzing]);

  const update = useCallback((patch: Partial<SkillProfileDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
  }, []);

  const reload = useCallback(() => {
    setLoading(true);
    setLoadError(null);
    setAttempt((current) => current + 1);
  }, []);

  const errors = validateProfile(draft);
  const hasErrors = Object.keys(errors).length > 0;
  const dirty = serializeSkillDraft(draft) !== serializeSkillDraft(savedDraft);
  const stale =
    Boolean(analysis) &&
    (dirty || isAnalysisStale(profileRecord, savedSkills, analysis));

  const persistCurrentDraft = async () => {
    const syncCallback = (localKey: string, serverSkill: UserSkillRecord) => {
      setDraft((curr) => ({
        ...curr,
        skills: curr.skills.map((s) =>
          s.localKey === localKey ? { ...s, id: serverSkill.id } : s,
        ),
      }));
    };

    const synced = await skillService.saveProfileAndSkills(
      draft,
      savedSkills,
      syncCallback,
    );
    const nextDraft = mapProfileToDraft(synced.profileRecord, synced.skills);
    setProfileRecord(synced.profileRecord);
    setSavedSkills(synced.skills);
    setSavedDraft(nextDraft);
    setDraft(nextDraft);
    return nextDraft;
  };

  const refreshSavedSnapshotSilently = async () => {
    try {
      const latest = await skillService.loadProfileAndSkills();
      setProfileRecord(latest.profileRecord);
      setSavedSkills(latest.skills);
      setSavedDraft(mapProfileToDraft(latest.profileRecord, latest.skills));
    } catch {
      /* abaikan agar pesan error asli tetap tampil ke pengguna */
    }
  };

  const saveProfile = async (): Promise<ActionResult> => {
    setShowErrors(true);
    if (hasErrors) {
      return { ok: false, message: 'Periksa kembali bagian yang ditandai merah.' };
    }

    setSaving(true);
    try {
      await persistCurrentDraft();
      setShowErrors(false);
      return { ok: true, message: 'Profil Skill berhasil disimpan.' };
    } catch (err: unknown) {
      await refreshSavedSnapshotSilently();
      return {
        ok: false,
        message:
          err instanceof ApiError
            ? err.message
            : 'Gagal menyimpan Profil Skill. Silakan coba lagi.',
      };
    } finally {
      setSaving(false);
    }
  };

  const runAnalysis = async (): Promise<ActionResult> => {
    setShowErrors(true);
    if (hasErrors) {
      return { ok: false, message: 'Periksa kembali bagian yang ditandai merah.' };
    }

    setAnalyzing(true);
    setProgressText('Menyimpan Profil Skill dan daftar keahlian Anda…');
    try {
      const savedSnapshot = await persistCurrentDraft();
      setShowErrors(false);

      setProgressText(WORKFLOW_PROGRESS_STEPS[0]);
      const result = await skillService.runWorkflow1(savedSnapshot, goalNote);

      if (result.analysis) {
        setAnalysis(result.analysis);
      }
      setOpportunitiesCount(result.opportunitiesCount);
      setGoalNote('');

      return {
        ok: true,
        message:
          result.opportunitiesCount > 0
            ? `Analisis selesai! ${result.opportunitiesCount} peluang layanan baru siap ditinjau.`
            : 'Analisis Skill selesai dan sudah tersimpan.',
      };
    } catch (err: unknown) {
      await refreshSavedSnapshotSilently();
      return {
        ok: false,
        message:
          err instanceof ApiError
            ? err.message
            : 'Analisis Skill gagal dijalankan. Silakan coba beberapa saat lagi.',
      };
    } finally {
      setAnalyzing(false);
      setProgressText('');
    }
  };

  return {
    loading,
    loadError,
    reload,
    draft,
    update,
    goalNote,
    setGoalNote,
    errors: showErrors ? errors : {},
    completeness: getCompleteness(draft),
    dirty,
    stale,
    analysis,
    opportunitiesCount,
    analyzing,
    progressText,
    saving,
    saveProfile,
    runAnalysis,
  };
}