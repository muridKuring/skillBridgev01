import type { CSSProperties } from "react";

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
        desc: "Menentukan prioritas produk dari kebutuhan pengguna.",
        color: "#f7f3ec",
        photo: "/assets/team-photo-1.jpeg",
    },
    {
        name: "Nuraidils Setyawan",
        initials: "NS",
        role: "Developer",
        desc: "Mengembangkan aplikasi sesuai dengan prioritas.",
        color: "#0091ff",
        photo: "/assets/team-photo-2.jpeg",
    },
    {
        name: "Faizal Dwi Ramadhan",
        initials: "FD",
        role: "Designer",
        desc: "Merancang desain aplikasi sesuai dengan kebutuhan.",
        color: "#ff1100",
        photo: "/assets/team-photo-3.jpg",
    },
    {
        name: "I Gede Satrio",
        initials: "IG",
        role: "Developer",
        desc: "Mengembangkan aplikasi sesuai dengan prioritas.",
        color: "#ffe500",
        photo: "/assets/team-photo-4.jpg",
    },
];

export default function Team() {
    return (
        <section className="section container" aria-labelledby="tim">
            <h2 id="tim" className="h2">
                Kenali tim kami
            </h2>

            <ul className="team-grid" style={{ listStyle: "none" }}>
                {members.map((m) => (
                    <li key={m.name} className="member" style={{ "--c": m.color } as CSSProperties}>
                        <div className="member-photo">
                            {m.photo ? (
                                <img src={m.photo} alt={`Foto ${m.name}`} width={388} height={310} loading="lazy" />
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
                    </li>
                ))}
            </ul>
        </section>
    );
}
