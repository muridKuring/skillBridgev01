import type { TextareaHTMLAttributes } from 'react';
export default function Textarea(props:TextareaHTMLAttributes<HTMLTextAreaElement>){return <textarea {...props} className="w-full rounded-lg border-2 border-slate-900 px-3 py-2 outline-none focus:ring-2 focus:ring-[#0A84FF]"/>}
