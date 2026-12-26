import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/useAuth";
import { paths } from "../../routes/paths";
import { LogoMark } from "./icons";

const links = [
    { id: "beranda", label: "Beranda" },
    { id: "tentang-kami", label: "Tentang Kami" },
    { id: "alur-kerja", label: "Alur Kerja" },
    { id: "fitur", label: "Fitur" },
] as const;

type SectionId = (typeof links)[number]["id"];

export default function Navbar() {
    const { user, loading } = useAuth();
    const [active, setActive] = useState<SectionId>("beranda");
    const [open, setOpen] = useState(false);
    const locked = useRef(false);
    const lockTimer = useRef<number | undefined>(undefined);
    const wrapRef = useRef<HTMLDivElement>(null);

    const ctaTo = user ? paths.dashboard : "/daftar";
    const ctaLabel = user ? "Buka Beranda" : "Daftar";

    // Menandai bagian yang sedang dilihat saat halaman di-scroll.
    useEffect(() => {
        let frame = 0;

        const update = () => {
            frame = 0;
            if (locked.current) return;

            const atBottom =
                window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
            let current: SectionId = atBottom ? links[links.length - 1].id : links[0].id;

            if (!atBottom) {
                const marker = window.scrollY + window.innerHeight * 0.35;
                for (const link of links) {
                    const el = document.getElementById(link.id);
                    if (el && el.getBoundingClientRect().top + window.scrollY <= marker) {
                        current = link.id;
                    }
                }
            }
            setActive(current);
        };

        const onScroll = () => {
            if (!frame) frame = window.requestAnimationFrame(update);
        };

        update();
        window.addEventListener("scroll", onScroll, { passive: true });
        window.addEventListener("resize", onScroll);
        return () => {
            window.removeEventListener("scroll", onScroll);
            window.removeEventListener("resize", onScroll);
            window.cancelAnimationFrame(frame);
            window.clearTimeout(lockTimer.current);
        };
    }, []);

    // Menu mobile: tutup dengan Escape atau klik di luar.
    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") setOpen(false);
        };
        const onPointer = (e: PointerEvent) => {
            if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
        };
        document.addEventListener("keydown", onKey);
        document.addEventListener("pointerdown", onPointer);
        return () => {
            document.removeEventListener("keydown", onKey);
            document.removeEventListener("pointerdown", onPointer);
        };
    }, [open]);

    const go = (id: SectionId) => {
        // Kunci sebentar agar penanda tidak berkedip selama scroll halus berjalan.
        locked.current = true;
        setActive(id);
        setOpen(false);
        window.clearTimeout(lockTimer.current);
        lockTimer.current = window.setTimeout(() => {
            locked.current = false;
        }, 700);
    };

    return (
        <header className="nav-wrap" ref={wrapRef}>
            <div className="nav">
                <a href="#beranda" className="nav-brand" aria-label="SkillBridge, kembali ke Beranda" onClick={() => go("beranda")}>
                    <LogoMark className="nav-brand-mark" />
                    <span>
                        <b>Skill</b>Bridge
                    </span>
                </a>

                <nav className="nav-primary" aria-label="Navigasi utama">
                    <ul className="nav-links">
                        {links.map((link) => (
                            <li key={link.id}>
                                <a
                                    href={`#${link.id}`}
                                    className={`nav-link${active === link.id ? " is-active" : ""}`}
                                    aria-current={active === link.id ? "location" : undefined}
                                    onClick={() => go(link.id)}
                                >
                                    {link.label}
                                </a>
                            </li>
                        ))}
                    </ul>
                </nav>

                {loading ? (
                    <span
                        className="nav-cta"
                        role="status"
                        aria-busy="true"
                        style={{ opacity: 0.75, pointerEvents: "none" }}
                    >
                        Memuat...
                    </span>
                ) : (
                    <Link to={ctaTo} className="nav-cta">
                        {ctaLabel}
                    </Link>
                )}

                <button
                    type="button"
                    className="nav-toggle"
                    aria-expanded={open}
                    aria-controls="menu-mobile"
                    aria-label={open ? "Tutup menu" : "Buka menu"}
                    onClick={() => setOpen((v) => !v)}
                >
                    <span />
                    <span />
                    <span />
                </button>

                <div id="menu-mobile" className="nav-menu" hidden={!open}>
                    {links.map((link) => (
                        <a
                            key={link.id}
                            href={`#${link.id}`}
                            className={active === link.id ? "is-active" : undefined}
                            aria-current={active === link.id ? "location" : undefined}
                            onClick={() => go(link.id)}
                        >
                            {link.label}
                        </a>
                    ))}
                    {loading ? (
                        <span
                            className="nav-menu-cta"
                            role="status"
                            aria-busy="true"
                            style={{ opacity: 0.75, pointerEvents: "none" }}
                        >
                            Memuat...
                        </span>
                    ) : (
                        <Link
                            to={ctaTo}
                            className="nav-menu-cta"
                            onClick={() => setOpen(false)}
                        >
                            {ctaLabel}
                        </Link>
                    )}
                </div>
            </div>
        </header>
    );
}