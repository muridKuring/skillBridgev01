import { NavLink } from 'react-router-dom';
import { Icon, type IconName } from '../ui/Icons';
export default function NavItem({to,label,icon}:{to:string;label:string;icon:IconName}){return <NavLink to={to} className={({isActive})=>`flex items-center gap-3 rounded-lg border-2 px-3 py-2.5 text-sm font-bold ${isActive?'bg-[#0A84FF] border-slate-900':'border-transparent hover:border-slate-900'}`}><Icon name={icon} className="w-4 h-4"/>{label}</NavLink>}
