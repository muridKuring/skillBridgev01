// backend/src/routes/skillRoutes.js
import { Router } from 'express';
import { requireAuth } from '../middlewares/authMiddleware.js';
import { validateRequest } from '../middlewares/zodValidator.js';
import {
  createSkillSchema,
  updateSkillSchema,
  skillIdParamSchema,
} from '../validators/profileValidator.js';
import {
  listMySkills,
  addMySkill,
  updateMySkill,
  deleteMySkill,
} from '../controllers/profileController.js';

const router = Router();

// Seluruh endpoint skills wajib terautentikasi
router.use(requireAuth);

router.get('/', listMySkills);
router.post('/', validateRequest({ body: createSkillSchema }), addMySkill);
router.patch(
  '/:skillId',
  validateRequest({ params: skillIdParamSchema, body: updateSkillSchema }),
  updateMySkill
);
router.delete(
  '/:skillId',
  validateRequest({ params: skillIdParamSchema }),
  deleteMySkill
);

export default router;
