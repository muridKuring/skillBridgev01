import { DEFAULT_SKILLS } from '../data/skillProfileData';
export const skillService = { getProfile: () => Promise.resolve({ skills: DEFAULT_SKILLS, interests: ['UMKM'], experience: 'Pemula', confidence: 78 }) };
