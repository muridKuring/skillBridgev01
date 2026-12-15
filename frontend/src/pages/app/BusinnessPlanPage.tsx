import { useState } from 'react';
import PriceSimulator from '../../components/business-plan/PriceSimulator';
import PricingCard from '../../components/business-plan/PricingCard';
import ServiceChecklist from '../../components/business-plan/ServiceChecklist';
import DashboardLayout from '../../components/layout/DashboardLayout';
export default function BusinnessPlanPage(){const [price,setPrice]=useState(750000);return <DashboardLayout title="Business Plan" subtitle="Susun layanan dan simulasi harga"><div className="grid gap-4 lg:grid-cols-2"><div className="space-y-4 rounded-2xl border-2 border-slate-900 bg-white p-5"><ServiceChecklist services={['Desain landing page','Optimasi SEO','Dukungan 30 hari']}/><PriceSimulator value={price} onChange={setPrice}/></div><PricingCard title="Paket Layanan" price={price}/></div></DashboardLayout>}