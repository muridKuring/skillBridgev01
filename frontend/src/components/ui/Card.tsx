import type { HTMLAttributes } from 'react';
export default function Card({className='',...props}:HTMLAttributes<HTMLDivElement>){return <div {...props} className={`rounded-2xl border-2 border-slate-900 bg-white shadow-[3px_3px_0px_#0f172a] ${className}`}/>}
