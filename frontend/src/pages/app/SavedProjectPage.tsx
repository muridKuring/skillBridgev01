import ActionResultPanel from '../../components/saved-projects/ActionResultPanel';
import ProjectCard from '../../components/saved-projects/ProjectCard';
import VersionHistory from '../../components/saved-projects/VersionHistory';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { PROJECTS } from '../../data/projectsData';
export default function SavedProjectPage(){return <DashboardLayout title="Saved Projects" subtitle="Kelola proyek dan riwayat versi"><div className="grid gap-4 lg:grid-cols-[1fr_280px]"><div className="space-y-4">{PROJECTS.map(project=><ProjectCard key={project.id} project={project}/>)}<ActionResultPanel message="Proyek terakhir berhasil disimpan."/></div><VersionHistory/></div></DashboardLayout>}