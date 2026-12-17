import ActivityLog from '../../components/dashboard/ActivityLog';
import HeroBanner from '../../components/dashboard/HeroBanner';
import OpportunityList from '../../components/dashboard/OpportunityList';
import StatsGrid from '../../components/dashboard/StatsGrid';
import WorkflowProgress from '../../components/dashboard/Workflowprogress';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { useAuth } from '../../context/useAuth';
import { ACTIVITIES, OPPORTUNITIES, STATS, WORKFLOW, type Workflow } from '../../data/dashboardData';
import { usePendingApprovals } from '../../hooks/useApprovals';
import { getGreeting } from '../../lib/Greeting';

function getWorkflow(userId: string, isDemo: boolean, pending: number): Workflow {
  let hasAnalysis = isDemo;
  let hasSelection = false;
  let hasSavedPlan = false;
  try {
    hasAnalysis = hasAnalysis || localStorage.getItem(`sb_skill_analysis_${userId}`) !== null;
    hasSelection = localStorage.getItem(`sb_opportunity_selected_${userId}`) !== null;
    hasSavedPlan = localStorage.getItem(`sb_plan_${userId}`) !== null;
  } catch {
    return WORKFLOW;
  }

  if (!hasAnalysis) {
    return { ...WORKFLOW, current: 1, note: 'Lengkapi dan analisis profil skill untuk memulai.', cta: { label: 'Lengkapi Profil Skill', to: '/skill-profile' } };
  }
  if (!hasSelection) {
    return { ...WORKFLOW, current: 2, note: 'Pilih peluang layanan yang paling sesuai dengan skill-mu.', cta: { label: 'Pilih Peluang', to: '/opportunities' } };
  }
  if (!hasSavedPlan) {
    return { ...WORKFLOW, current: 3, note: 'Susun paket layanan dan simpan rencana bisnis.', cta: { label: 'Susun Rencana', to: '/business-plan' } };
  }
  if (pending > 0) {
    return { ...WORKFLOW, current: 5, note: `${pending} permintaan menunggu persetujuanmu.`, cta: { label: 'Tinjau Persetujuan', to: '/approval-center' } };
  }
  return { ...WORKFLOW, current: 4, note: 'Tinjau dan ajukan draf aset agar bisa diproses.', cta: { label: 'Tinjau Aset', to: '/asset-preview' } };
}

export default function DashboardPage() {
  const { user } = useAuth();
  const firstName = user?.fullName?.split(' ')[0] ?? 'Pengguna';
  const pending = usePendingApprovals();
  const stats = STATS.map((s) => (s.to === '/approval-center' ? { ...s, value: pending } : s));
  const workflow = getWorkflow(user?.id ?? 'guest', !!user?.isDemo, pending);

  return (
    <DashboardLayout
      title={`Selamat ${getGreeting()}, ${firstName}!`}
      subtitle="Ubah keterampilan digital menjadi peluang ekonomi."
    >
      <HeroBanner />
      <StatsGrid stats={stats} />
      <div className="grid gap-4 lg:grid-cols-2">
        <WorkflowProgress workflow={workflow} />
        <ActivityLog activities={ACTIVITIES} />
      </div>
      <OpportunityList items={OPPORTUNITIES} />
    </DashboardLayout>
  );
}