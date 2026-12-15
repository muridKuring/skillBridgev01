import { useState } from 'react';
import { APPROVALS } from '../data/approvalsData';
export function useApprovals() { const [items,setItems]=useState(APPROVALS); const decide=(id:string,status:'approved'|'rejected')=>setItems(v=>v.map(i=>i.id===id?{...i,status}:i)); return {items,decide}; }
