import { useState } from 'react';
import ApprovalCard from '../../components/approval/ApprovalCard';
import FinalConfirmCheckbox from '../../components/approval/FinalConfirmCheckbox';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { APPROVALS } from '../../data/approvalsData';

export default function ApprovalCenterPage(){const [checked,setChecked]=useState(false);return <DashboardLayout title="Approval Center" subtitle="Tinjau hasil sebelum dieksekusi" pendingApprovals={APPROVALS.length}><div className="grid gap-4"><div className="grid gap-4 md:grid-cols-2">{APPROVALS.map(item=><ApprovalCard key={item.id} item={item} onApprove={()=>{}} onReject={()=>{}}/>)} </div><FinalConfirmCheckbox checked={checked} onChange={setChecked}/></div></DashboardLayout>}