import Button from '../ui/Button';
export default function ApprovalActions({onApprove,onReject}:{onApprove:()=>void;onReject:()=>void}){return <div className="flex gap-2"><Button onClick={onApprove}>Setujui</Button><Button onClick={onReject} className="bg-white">Tolak</Button></div>}
