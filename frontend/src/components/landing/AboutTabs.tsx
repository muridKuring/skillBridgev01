import { useRef, useState } from "react";
import type { KeyboardEvent } from "react";

const tabs = [
    {
        id: "about",
        label: "About",
        text: "SkillBridge membantu pelajar dan mahasiswa mengubah keterampilan digital seperti desain, pemrograman, dan pembuatan konten menjadi paket layanan siap jual. Melalui AI Agent yang terstruktur, pengguna dapat memetakan potensi skill, meriset kebutuhan pasar nyata, hingga menyusun portofolio dan proposal penawaran dengan kendali penuh di setiap tahap persetujuan.",
    },
    {
        id: "latar-belakang",
        label: "Latar Belakang",
        text: "Banyak pelajar dan mahasiswa saat ini sudah memiliki keterampilan digital yang mumpuni mulai dari desain grafis, pengembangan web, hingga pembuatan konten namun sering terhenti pada tahap belajar tanpa tahu cara mengomersialkannya. Kebingungan dalam menentukan harga jasa, menyusun paket layanan, hingga mencari peluang klien yang relevan menjadi hambatan utama. SkillBridge hadir menjembatani kesenjangan ini dengan menghadirkan AI Agent yang membantu memetakan potensi skill menjadi penawaran bisnis siap pakai.",
    },
    {
        id: "dampak-tujuan",
        label: "Dampak & Tujuan",
        text: "SkillBridge bertujuan mempercepat transisi pelajar dan mahasiswa dari sekadar menguasai skill teknis menjadi talenta digital yang siap berkarya dan mandiri secara ekonomi. Melalui pendampingan AI Agent yang terukur, pengguna didorong untuk membangun portofolio profesional pertamanya, memahami standar nilai jasa di pasar, serta meningkatkan kepercayaan diri dalam menawarkan layanan kepada UMKM maupun klien nyata dengan tetap menjaga kontrol penuh di setiap keputusan akhir.",
    },
] as const;

export default function AboutTabs() {
    const [index, setIndex] = useState(0);
    const refs = useRef<(HTMLButtonElement | null)[]>([]);

    const select = (next: number) => {
        const i = (next + tabs.length) % tabs.length;
        setIndex(i);
        refs.current[i]?.focus();
    };

    const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
        switch (e.key) {
            case "ArrowDown":
            case "ArrowRight":
                e.preventDefault();
                select(index + 1);
                break;
            case "ArrowUp":
            case "ArrowLeft":
                e.preventDefault();
                select(index - 1);
                break;
            case "Home":
                e.preventDefault();
                select(0);
                break;
            case "End":
                e.preventDefault();
                select(tabs.length - 1);
                break;
        }
    };

    return (
        <section id="tentang-kami" className="about grid-background container" aria-label="Tentang SkillBridge">
            <div className="about-grid">
                <div className="about-card">
                    <p
                        id={`panel-${tabs[index].id}`}
                        role="tabpanel"
                        aria-labelledby={`tab-${tabs[index].id}`}
                        className="about-panel"
                    >
                        {tabs[index].text}
                    </p>
                </div>

                <div className="about-tabs" role="tablist" aria-label="Tentang SkillBridge" onKeyDown={onKeyDown}>
                    {tabs.map((tab, i) => (
                        <button
                            key={tab.id}
                            ref={(el) => {
                                refs.current[i] = el;
                            }}
                            id={`tab-${tab.id}`}
                            type="button"
                            role="tab"
                            className="about-tab"
                            aria-selected={i === index}
                            aria-controls={`panel-${tab.id}`}
                            tabIndex={i === index ? 0 : -1}
                            onClick={() => setIndex(i)}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>
            </div>
        </section>
    );
}
