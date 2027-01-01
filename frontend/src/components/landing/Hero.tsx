import type { CSSProperties } from "react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/useAuth";
import { paths } from "../../routes/paths";
import { ArrowRight } from "./icons";

type Deco = {
    x: string;
    xs?: string;
    y?: string;
    ys?: string;
    w: number;
    h?: number;
    wm?: number;
    hm?: number;
    r: string;
    c: string;
    bw?: number;
    desktopOnly?: boolean;
};

// Balok dekoratif kecil dari desain asli. Posisi dinyatakan dalam persen lebar halaman.
const decos: Deco[] = [
    { x: "5.8%", xs: "6%", y: "167px", ys: "120px", w: 64, r: "10.49deg", c: "#0095ff", bw: 2 },
    { x: "88%", xs: "88%", y: "141px", ys: "120px", w: 48, r: "-54.12deg", c: "#0091ff" },
    { x: "91%", xs: "94%", y: "190px", ys: "166px", w: 48, wm: 18, hm: 14, r: "-34.44deg", c: "#ffe500" },
    { x: "74%", y: "128px", w: 32, h: 24, r: "14deg", c: "#ffe500", desktopOnly: true },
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
                    className={`deco deco-top ${d.desktopOnly ? "deco-desktop-only" : ""}`}
                    style={
                        {
                            "--x": d.x,
                            "--xs": d.xs,
                            "--y": d.y,
                            "--ys": d.ys,
                            "--w": `${d.w}px`,
                            "--h": d.h ? `${d.h}px` : undefined,
                            "--wm": d.wm ? `${d.wm}px` : undefined,
                            "--hm": d.hm ? `${d.hm}px` : undefined,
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
                    <div className="hero-cta">
                        <span className="hero-cta-deco" aria-hidden="true" />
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
                </div>

                <div className="hero-art">
                    <div className="hero-art-frame">
                        <img
                            src="/assets/ilustrasi-landingpage.svg"
                            width={1020}
                            height={680}
                            alt="Ilustrasi seorang pelajar membawa laptop menyeberangi jembatan menuju peluang penghasilan"
                            fetchPriority="high"
                        />
                    </div>
                </div>
            </div>
        </section>
    );
}