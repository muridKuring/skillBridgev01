import type { ButtonHTMLAttributes } from 'react';
export default function Button({className='',...props}:ButtonHTMLAttributes<HTMLButtonElement>){return <button {...props} className={`rounded-lg border-2 border-slate-900 bg-[#0A84FF] px-4 py-2 font-bold text-slate-950 shadow-[2px_2px_0px_#0f172a] ${className}`}/>}
