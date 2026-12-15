import PitchDraftCard from '../../components/asset-preview/PitchDraftCard';
import PortfolioPreviewCard from '../../components/asset-preview/PortfolioPreviewCard';
import ProposalPreviewCard from '../../components/asset-preview/ProposalPreviewCard';
import DashboardLayout from '../../components/layout/DashboardLayout';
export default function AssetPreviewPage(){return <DashboardLayout title="Asset Preview" subtitle="Tinjau aset yang akan digunakan"><div className="grid gap-4 md:grid-cols-3"><PitchDraftCard/><ProposalPreviewCard/><PortfolioPreviewCard/></div></DashboardLayout>}