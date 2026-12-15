import { createContext, useContext, useState, type ReactNode } from 'react';
import { APPROVALS } from '../data/approvalsData';
const Context=createContext({items:APPROVALS, approve:(id:string)=>{void id}});
export function ApprovalProvider({children}:{children:ReactNode}){const [items,setItems]=useState(APPROVALS);const approve=(id:string)=>setItems(v=>v.map(i=>i.id===id?{...i,status:'approved' as const}:i));return <Context.Provider value={{items,approve}}>{children}</Context.Provider>}
export const useApprovalsContext=()=>useContext(Context);
