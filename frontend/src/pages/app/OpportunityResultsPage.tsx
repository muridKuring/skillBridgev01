import OpportunityCard from '../../components/opportunities/OpportunityCard';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { OPPORTUNITY_RESULTS } from '../../data/opportunitiesData';
export default function OpportunityResultsPage(){return <DashboardLayout title="Opportunity Results" subtitle="Peluang paling sesuai dengan skillmu"><div className="grid gap-4 md:grid-cols-2">{OPPORTUNITY_RESULTS.map(item=><OpportunityCard key={item.id} item={item}/>)}</div></DashboardLayout>}