const explore = [
    { href: "#beranda", label: "Beranda" },
    { href: "#tentang-kami", label: "Tentang Kami" },
    { href: "#alur-kerja", label: "Alur Kerja" },
    { href: "#fitur", label: "Fitur" },
];

const features = ["AI Skill Analisis", "Riset Pasar Bersumber", "Bisnis Aset Generator", "Human Approval Center"];

export default function Footer() {
    return (
        <footer className="footer">
            <div className="footer-strip" aria-hidden="true">
                <i style={{ background: "#ff0000" }} />
                <i style={{ background: "#0090fd" }} />
                <i style={{ background: "#ffd401" }} />
            </div>

            <div className="footer-inner">
                <div className="footer-cols">
                    <div className="footer-id">
                        <p className="eyebrow footer-eyebrow">DARI SKILL KE LAYANAN</p>
                        <p className="footer-brand-name">
                            <a href="#beranda" aria-label="Kembali ke bagian Beranda">
                                Skill<span>Bridge</span>
                            </a>
                        </p>
                        <p className="footer-desc">Ubah keterampilan digitalmu menjadi layanan yang siap ditawarkan.</p>
                    </div>

                    <nav className="footer-col" aria-label="Jelajahi">
                        <p className="eyebrow footer-eyebrow">JELAJAHI</p>
                        <ul>
                            {explore.map((l) => (
                                <li key={l.href}>
                                    <a href={l.href}>{l.label}</a>
                                </li>
                            ))}
                        </ul>
                    </nav>

                    <nav className="footer-col" aria-label="Fitur">
                        <p className="eyebrow footer-eyebrow">FITUR</p>
                        <ul>
                            {features.map((f) => (
                                <li key={f}>
                                    <a href="#fitur">{f}</a>
                                </li>
                            ))}
                        </ul>
                    </nav>
                </div>

                <div className="footer-mark eyebrow">
                    <i style={{ background: "#ff0000" }} />
                    <i style={{ background: "#0090fd" }} />
                    <i style={{ background: "#ffd401" }} />
                    <span>SKILL-TO-SERVICE</span>
                </div>

                <div className="footer-base">
                    <span>© SkillBridge</span>
                    <div className="footer-base-actions">
                        <span>Skill digital, layanan nyata.</span>
                        <a className="footer-top" href="#beranda" aria-label="Kembali ke atas">
                            <span aria-hidden="true">↑</span>
                            Kembali ke atas
                        </a>
                    </div>
                </div>
            </div>
        </footer>
    );
}
