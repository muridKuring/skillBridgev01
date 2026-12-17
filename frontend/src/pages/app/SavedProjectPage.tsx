import { useEffect, useState } from "react";
import ProjectCard from "../../components/saved-projects/ProjectCard";
import VersionHistory, { type Version } from "../../components/saved-projects/VersionHistory";
import ActionResultPanel from "../../components/saved-projects/ActionResultPanel";
import "../../index.css"; 
import DashboardLayout from '../../components/layout/DashboardLayout';
import { getGreeting } from '../../lib/Greeting';
import { useAuth } from '../../context/useAuth';




// Sesuaikan dengan routes/paths.ts
const LINKS = {
  skill: "/skill-profile",
  plan: "/business-plan",
  assets: "/asset-preview",
  approval: "/approval-center",
};

// Data contoh. Nanti ganti dengan useProjects()
const INITIAL: Version[] = [
  { version: 2, note: "diedit Alex", date: "10 Des 09.12" },
  { version: 1, note: "dibuat agen", date: "9 Des 15.40" },
];

export default function SavedProjectPage() {
  const [versions, setVersions] = useState(INITIAL);
  const [undo, setUndo] = useState<Version[] | null>(null);

  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => setUndo(null), 8000);
    return () => clearTimeout(timer);
  }, [undo]);

  const restore = (from: number) => {
    const date = new Intl.DateTimeFormat("id-ID", {
      day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
    }).format(new Date());
    setUndo(versions);
    setVersions([{ version: versions[0].version + 1, note: `dipulihkan dari v${from}`, date }, ...versions]);
  };
    const { user } = useAuth();
   const firstName = user?.fullName?.split(' ')[0] ?? 'Pengguna';

  return (
     <DashboardLayout
          title={`Selamat ${getGreeting()}, ${firstName}!`}
          subtitle="From Digital Skills to Economic Opportunities.">

    <div className="sp">
      <div className="sp-grid sp-grid--projects">
        <ProjectCard title="Analisis Skill" badge="v1" tone="yellow" description="UI/UX + Frontend" to={LINKS.skill} />
        <ProjectCard title="Peluang & Rencana" badge={`v${versions[0].version}`} tone="blue" description="Landing Page UMKM" to={LINKS.plan} />
        <ProjectCard title="Aset Bisnis" badge="Draf" tone="white" description="Portofolio, proposal, pitch" to={LINKS.assets} />
      </div>
      <div className="sp-grid sp-grid--panels">
        <VersionHistory versions={versions} onRestore={restore} />
        <ActionResultPanel pending={3} to={LINKS.approval} />
      </div>
      <div role="status">
        {undo && (
          <div className="sp-toast">
            <span>Versi dipulihkan sebagai v{versions[0].version}</span>
            <button type="button" className="sp-btn" onClick={() => { setVersions(undo); setUndo(null); }}>
              Urungkan
            </button>
          </div>
        )}
      </div>
    </div>
    </DashboardLayout>
  );
}