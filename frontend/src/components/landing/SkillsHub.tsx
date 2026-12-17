import { ArrowRight } from "./icons";

const skills = [
    "Web Development",
    "Digital Marketing",
    "UI/UX Design",
    "Video Editing",
    "Copywriting",
    "Graphic Design",
    "Manajemen Media Sosial",
    "Illustration",
    "Data Analisis",
];

export default function SkillsHub() {
    return (
        <section className="section container hub" aria-labelledby="pusat-kendali">
            <span className="sticker sticker--plus" aria-hidden="true">
                +
            </span>
            <span className="sticker sticker--next" aria-hidden="true">
                <ArrowRight size={32} />
            </span>

            <h2 id="pusat-kendali" className="hub-title">
                Pusat Kendali Untuk Semua Skill Digitalmu
            </h2>
            <p className="hub-sub">
                Temukan peluang dari skill yang kamu punya, lalu ubah jadi layanan yang siap ditawarkan.
            </p>

            <div className="rule-label eyebrow">
                <span>BIDANG KETERAMPILAN</span>
            </div>
            <div className="chips-box">
                <ul className="chips">
                    {skills.map((skill) => (
                        <li key={skill} className="chip">
                            {skill}
                        </li>
                    ))}
                </ul>
            </div>
        </section>
    );
}
