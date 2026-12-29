import type { CSSProperties } from "react";

const features = [
    {
        key: "A",
        color: "#ff0e00",
        light: false,
        title: "AI Skill Analisis",
        text: "Kenali keahlian dan temukan layanan yang cocok dengan kemampuanmu.",
    },
    {
        key: "B",
        color: "#0091ff",
        light: false,
        title: "Riset Pasar Bersumber",
        text: "Telusuri peluang pasar dari sumber yang bisa kamu periksa.",
    },
    {
        key: "C",
        color: "#ffe500",
        light: true,
        title: "Bisnis Aset Generator",
        text: "Susun paket layanan, estimasi harga, dan materi penawaran.",
    },
    {
        key: "D",
        color: "#ffffff",
        light: true,
        title: "Human Approval Center",
        text: "Tinjau dan setujui hasil sebelum agen menjalankan tindakan.",
    },
];

export default function Features() {
    return (
        <section id="fitur" className="section container" aria-labelledby="fitur-judul">
            <h2 id="fitur-judul" className="feat-title">
                FITUR - <span className="hl">FITUR</span> SKILL<span className="red">BRIDGE</span>
            </h2>
            <p className="feat-intro">
                Empat bagian yang saling terhubung, dari mengenali kemampuan hingga menyiapkan layanan yang siap ditawarkan.
            </p>

            <ul className="feat-grid">
                {features.map((f, index) => (
                    <li
                        key={f.key}
                        className="feature sb-rise"
                        style={{ "--rise-delay": `${index * 90}ms` } as CSSProperties}
                    >
                        <div className="feature-face">
                            <div className="feature-top">
                                <span
                                    className="feature-badge"
                                    aria-hidden="true"
                                    style={{ "--c": f.color, color: f.light ? "#000" : "#fff" } as CSSProperties}
                                >
                                    {f.key}
                                </span>
                                <h3 className="feature-name">{f.title}</h3>
                            </div>
                            <p className="feature-text">{f.text}</p>
                        </div>
                    </li>
                ))}
            </ul>
        </section>
    );
}
