import { Link } from "react-router-dom";
import { useAuth } from "../../context/useAuth";
import { paths } from "../../routes/paths";
import { ArrowRight } from "./icons";

export default function CallToAction() {
    const { user, loading } = useAuth();
    const ctaTo = user ? paths.dashboard : "/daftar";
    const ctaLabel = user ? "Buka Beranda" : "Daftar";

    return (
        <section className="section container" aria-labelledby="cta-judul">
            <div className="cta-box">
                <div className="cta-main">
                    <div>
                        <p className="eyebrow">LANGKAH PERTAMA</p>
                        <h2 id="cta-judul" className="cta-title">
                            Mulai dari skillmu.
                        </h2>
                        <p className="cta-text">Susun layanan yang siap ditawarkan, dengan panduan dari SkillBridge.</p>
                    </div>
                    {loading ? (
                        <span
                            className="btn btn-cream"
                            role="status"
                            aria-busy="true"
                            style={{ opacity: 0.75, pointerEvents: "none" }}
                        >
                            Memuat...
                        </span>
                    ) : (
                        <Link to={ctaTo} className="btn btn-cream">
                            {ctaLabel}
                            <ArrowRight size={28} />
                        </Link>
                    )}
                </div>
                <div className="cta-foot eyebrow">SKILL / RISET / APPROVAL</div>
            </div>
        </section>
    );
}