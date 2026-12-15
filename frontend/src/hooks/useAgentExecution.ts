import { useState } from 'react';
export function useAgentExecution() { const [running,setRunning]=useState(false); return { running, start:()=>setRunning(true), stop:()=>setRunning(false) }; }
