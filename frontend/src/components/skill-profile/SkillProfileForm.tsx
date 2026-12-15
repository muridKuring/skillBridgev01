import Input from '../ui/Input'; import Textarea from '../ui/Textarea'; import Button from '../ui/Button';
export default function SkillProfileForm(){return <form className="space-y-3" onSubmit={e=>e.preventDefault()}><Input placeholder="Nama skill utama"/><Textarea placeholder="Pengalaman atau pencapaian"/><Button type="submit">Simpan Profil</Button></form>}
