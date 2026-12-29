import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '../services/api';
import {
  EMPTY_SKILL_PROFILE,
  getCompleteness,
  isAnalysisStale,
  mapProfileToDraft,
  serializeSkillDraft,
  skillService,
  summarizeProfileBlockReason,
  validateProfile,
} from '../services/skillService';
import type {
  ActionResult,
  SkillAnalysis,
  SkillProfileDraft,
  SkillProfileRecord,
  UserSkillRecord,
} from '../types/skill';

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
  const [showErrors, setShowErrors] = useState(false);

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

  const savedBlockReason = summarizeProfileBlockReason(profileRecord, savedDraft);
  const profileReady = savedBlockReason === null;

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
    profileReady,
    profileBlockReason: savedBlockReason,
    analysis,
    opportunitiesCount,
    saving,
    saveProfile,
  };
}