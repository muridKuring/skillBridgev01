import { useEffect, useState, type CSSProperties } from "react";
import Button from "../ui/Button";
import Modal from "../ui/Modal";

type Member = {
    name: string;
    initials: string;
    role: string;
    desc: string;
    color: string;
    photo?: string;
};

const members: Member[] = [
    {
        name: "Achmad Hafidzar",
        initials: "AH",
        role: "Project Manager",
        desc: "Merencanakan roadmap SkillBridge dan memastikan setiap fitur menyelesaikan kebutuhan pengguna.",
        color: "#f7f3ec",
        photo: "/assets/team-photo-1.jpeg",
    },
    {
        name: "Nuraidils Setyawan",
        initials: "NS",
        role: "Developer",
        desc: "Membangun alur layanan AI dan fitur agar pengalaman pengguna tetap lancar.",
        color: "#0091ff",
        photo: "/assets/team-photo-2.jpeg",
    },
    {
        name: "Faizal Dwi Ramadhan",
        initials: "FD",
        role: "Designer",
        desc: "Merancang tampilan dan alur penggunaan yang jelas, konsisten, serta mudah dipahami.",
        color: "#ff1100",
        photo: "/assets/team-photo-3.jpg",
    },
    {
        name: "I Gede Satrio",
        initials: "IG",
        role: "Developer",
        desc: "Mengimplementasikan integrasi sistem dan memastikan fitur SkillBridge bekerja dengan andal.",
        color: "#ffe500",
        photo: "/assets/team-photo-4.jpg",
    },
];

export default function Team() {
    const [selectedMember, setSelectedMember] = useState<Member | null>(null);

    useEffect(() => {
        return () => {
            document.documentElement.classList.remove("sb-team-profile-open");
        };
    }, []);

    const openProfile = (member: Member) => {
        document.documentElement.classList.add("sb-team-profile-open");
        setSelectedMember(member);
    };

    const closeProfile = () => {
        document.documentElement.classList.remove("sb-team-profile-open");
        setSelectedMember(null);
    };

    return (
        <section className="section container" aria-labelledby="tim">
            <h2 id="tim" className="h2">
                Kenali tim kami
            </h2>

            <ul className="team-grid" style={{ listStyle: "none" }}>
                {members.map((m) => (
                    <li key={m.name}>
                        <button
                            type="button"
                            className="member member-trigger"
                            style={{ "--c": m.color } as CSSProperties}
                            aria-label={`Lihat profil ${m.name}`}
                            aria-haspopup="dialog"
                            onClick={() => openProfile(m)}
                        >
                            <div className="member-photo">
                                {m.photo ? (
                                    <img src={m.photo} alt="" width={388} height={310} loading="lazy" />
                                ) : (
                                    <span className="member-initials" aria-hidden="true">
                                        {m.initials}
                                    </span>
                                )}
                            </div>
                            <div>
                                <h3 className="member-name">{m.name}</h3>
                                <p className="member-role">{m.role}</p>
                            </div>
                            <div className="vm-rule" />
                            <p className="member-desc">{m.desc}</p>
                            <span className="member-action">
                                Lihat profil <span aria-hidden="true">→</span>
                            </span>
                        </button>
                    </li>
                ))}
            </ul>

            {selectedMember && (
                <Modal
                    open
                    size="md"
                    compactMobile
                    compensateScrollbar={false}
                    tone="yellow"
                    title={selectedMember.name}
                    onClose={closeProfile}
                    footer={
                        <Button
                            variant="primary"
                            onClick={closeProfile}
                        >
                            Tutup profil
                        </Button>
                    }
                >
                    <div className="member-detail-layout">
                        <div
                            className="member-detail-photo"
                            style={{ "--c": selectedMember.color } as CSSProperties}
                        >
                            {selectedMember.photo ? (
                                <img
                                    src={selectedMember.photo}
                                    alt={`Foto ${selectedMember.name}`}
                                    width={388}
                                    height={310}
                                />
                            ) : (
                                <span className="member-initials" aria-hidden="true">
                                    {selectedMember.initials}
                                </span>
                            )}
                        </div>
                        <div className="member-detail-info">
                            <div className="rounded-lg border-2 border-slate-900 bg-[#FAF6EE] px-3 py-2.5">
                                <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-slate-600">
                                    Peran di SkillBridge
                                </p>
                                <p className="mt-1 text-lg font-extrabold text-slate-950">
                                    {selectedMember.role}
                                </p>
                            </div>
                            <div className="border-l-4 border-[#FFD600] pl-3">
                                <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-slate-600">
                                    Kontribusi
                                </p>
                                <p className="mt-1 text-sm leading-relaxed text-slate-800">
                                    {selectedMember.desc}
                                </p>
                            </div>
                        </div>
                    </div>
                </Modal>
            )}
        </section>
    );
}
