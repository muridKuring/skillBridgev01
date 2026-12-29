import { profileService } from '../services/profileService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const getMyProfile = asyncHandler(async (req, res) => {
  const profile = await profileService.getSkillProfileWithSkills(req.user.id);

  return sendSuccess(res, {
    data: { profile },
    message: profile
      ? 'Profil keterampilan berhasil dimuat'
      : 'Pengguna belum memiliki profil keterampilan',
  });
});

export const upsertMyProfile = asyncHandler(async (req, res) => {
  const payload = req.validated?.body ?? req.body;
  const profile = await profileService.upsertSkillProfile(req.user.id, payload);

  return sendSuccess(res, {
    data: { profile },
    message: 'Profil keterampilan berhasil disimpan',
  });
});

export const listMySkills = asyncHandler(async (req, res) => {
  const skills = await profileService.listUserSkills(req.user.id);

  return sendSuccess(res, {
    data: { skills },
    message: 'Daftar keterampilan berhasil dimuat',
  });
});

export const addMySkill = asyncHandler(async (req, res) => {
  const payload = req.validated?.body ?? req.body;
  const skill = await profileService.createUserSkill(req.user.id, payload);

  return sendSuccess(res, {
    statusCode: 201,
    data: { skill },
    message: 'Keterampilan berhasil ditambahkan',
  });
});

export const updateMySkill = asyncHandler(async (req, res) => {
  const { skillId } = req.validated.params;
  const payload = req.validated?.body ?? req.body;
  const skill = await profileService.updateUserSkill(req.user.id, skillId, payload);

  return sendSuccess(res, {
    data: { skill },
    message: 'Keterampilan berhasil diperbarui',
  });
});

export const deleteMySkill = asyncHandler(async (req, res) => {
  const { skillId } = req.validated.params;
  const result = await profileService.deleteUserSkill(req.user.id, skillId);

  return sendSuccess(res, {
    data: result,
    message: 'Keterampilan berhasil dihapus',
  });
});