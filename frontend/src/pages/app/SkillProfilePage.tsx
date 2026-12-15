import ConfidenceBadge from '../../components/skill-profile/ConfidenceBadge';
import SkillAnalysisCard from '../../components/skill-profile/SkillAnalysisCard';
import SkillProfileForm from '../../components/skill-profile/SkillProfileForm';
import SkillTagInput from '../../components/skill-profile/SkillTagInput';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { DEFAULT_SKILLS } from '../../data/skillProfileData';
export default function SkillProfilePage(){return <DashboardLayout title="Skill Profile" subtitle="Pahami kekuatan dan minatmu"><div className="grid gap-4 lg:grid-cols-2"><div className="space-y-4 rounded-2xl border-2 border-slate-900 bg-white p-5"><ConfidenceBadge value={78}/><SkillTagInput skills={DEFAULT_SKILLS}/><SkillProfileForm/></div><SkillAnalysisCard/></div></DashboardLayout>}