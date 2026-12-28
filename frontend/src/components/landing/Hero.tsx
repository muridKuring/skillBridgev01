import type { CSSProperties } from "react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/useAuth";
import { paths } from "../../routes/paths";
import { ArrowRight } from "./icons";

type Deco = {
    x: string;
    y?: string;
    ys?: string;
    b?: string;
    w: number;
    h?: number;
    r: string;
    c: string;
    bw?: number;
    low?: boolean;
};

// Balok dekoratif kecil dari desain asli. Posisi dinyatakan dalam persen lebar halaman.
const decos: Deco[] = [
    { x: "5.8%", y: "167px", ys: "96px", w: 64, r: "10.49deg", c: "#0095ff", bw: 2 },
    { x: "88%", y: "141px", ys: "92px", w: 48, r: "-54.12deg", c: "#0091ff" },
    { x: "91%", y: "190px", ys: "132px", w: 48, r: "-34.44deg", c: "#ffe500" },
    { x: "17%", b: "86px", w: 67, r: "-140.74deg", c: "#ffe500", low: true },
    { x: "27%", b: "70px", w: 42, r: "173.85deg", c: "#0091ff", low: true },
    { x: "66%", b: "64px", w: 86, h: 36, r: "173.85deg", c: "#0091ff", low: true },
];
const heroTitle = "SkillBridge";

export default function Hero() {
    const { user, loading } = useAuth();
    const [typedLength, setTypedLength] = useState(() =>
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
            ? heroTitle.length
            : 0
    );
    const ctaTo = user ? paths.dashboard : "/daftar";
    const ctaLabel = user ? "Beranda" : "Mulai Sekarang";

    useEffect(() => {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            return;
        }

        let length = 0;
        let deleting = false;
        let timer = 0;

        const typeNext = () => {
            if (!deleting && length < heroTitle.length) {
                length += 1;
                setTypedLength(length);
                timer = window.setTimeout(typeNext, 90);
                return;
            }

            if (!deleting) {
                timer = window.setTimeout(() => {
                    deleting = true;
                    typeNext();
                }, 2000);
                return;
            }

            if (length > 0) {
                length -= 1;
                setTypedLength(length);
                timer = window.setTimeout(typeNext, 45);
                return;
            }

            deleting = false;
            timer = window.setTimeout(typeNext, 250);
        };

        typeNext();
        return () => window.clearTimeout(timer);
    }, []);

    const typedTitle = heroTitle.slice(0, typedLength);
    const skillPart = typedTitle.slice(0, 5);
    const bridgePart = typedTitle.slice(5);

    return (
        <section id="beranda" className="hero" aria-labelledby="judul-utama">
            {decos.map((d, i) => (
                <span
                    key={i}
                    aria-hidden="true"
                    className={`deco ${d.low ? "deco-low" : "deco-top"}`}
                    style={
                        {
                            "--x": d.x,
                            "--y": d.y,
                            "--ys": d.ys,
                            "--b": d.b,
                            "--w": `${d.w}px`,
                            "--h": d.h ? `${d.h}px` : undefined,
                            "--r": d.r,
                            "--c": d.c,
                            "--bw": d.bw ? `${d.bw}px` : undefined,
                        } as CSSProperties
                    }
                />
            ))}

            <div className="hero-grid">
                <div className="hero-copy">
                    <h1 id="judul-utama" className="hero-logo" aria-label={heroTitle}>
                        <span
                            className="hero-typewriter"
                            aria-hidden="true"
                        >
                            {skillPart}<span>{bridgePart}</span>
                        </span>
                    </h1>
                    <p className="hero-tag">
                        <span>Dari Skill Jadi</span>
                        <span className="mark">Layanan Siap Jual</span>
                    </p>
                    <p className="hero-lead">
                        Isi profil skill, lalu biarkan AI Agent meriset pasar dan menyusun paket layanan. Kamu yang
                        menyetujui sebelum Agent bertindak.
                    </p>
                    {loading ? (
                        <span
                            className="btn btn-red"
                            role="status"
                            aria-busy="true"
                            style={{ opacity: 0.75, pointerEvents: "none" }}
                        >
                            Memuat...
                        </span>
                    ) : (
                        <Link to={ctaTo} className="btn btn-red">
                            {ctaLabel}
                            <ArrowRight />
                        </Link>
                    )}
                </div>

                <div className="hero-art">
                    <div className="hero-art-frame">
                        <img
                            src="/assets/6abb627dd265e1f7.png"
                            width={1280}
                            height={767}
                            alt="Ilustrasi seorang pelajar membawa laptop menyeberangi jembatan menuju peluang penghasilan"
                            fetchPriority="high"
                        />
                    </div>
                </div>
            </div>
        </section>
    );
}