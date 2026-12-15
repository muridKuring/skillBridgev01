import { formatCurrency } from '../../utils/formatCurrency';
export default function PricingCard({title,price}:{title:string;price:number}){return <div className="rounded-xl border-2 border-slate-900 p-4"><p className="font-extrabold">{title}</p><p className="mt-2 text-xl font-extrabold">{formatCurrency(price)}</p></div>}
