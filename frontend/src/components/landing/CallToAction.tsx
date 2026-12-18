import { Link } from "react-router-dom";
import { ArrowRight } from "./icons";

export default function CallToAction() {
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
                    <Link to="/daftar" className="btn btn-cream">
                        Daftar
                        <ArrowRight size={28} />
                    </Link>
                </div>
                <div className="cta-foot eyebrow">SKILL / RISET / APPROVAL</div>
            </div>
        </section>
    );
}
