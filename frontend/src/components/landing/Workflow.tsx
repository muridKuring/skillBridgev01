const steps = [
    {
        n: 1,
        title: "Isi Profil Skill",
        text: "Masukkan keterampilan digital, tingkat kemampuan, proyek yang pernah dibuat, minat, serta target penghasilanmu.",
        icon: "/assets/e820a64a9291e9ee.svg",
    },
    {
        n: 2,
        title: "AI Riset & Rencana",
        text: "AI Agent menganalisis skill, meriset peluang pasar bersumber, serta menyusun paket layanan dan estimasi harga.",
        icon: "/assets/d295e219e474fafe.svg",
    },
    {
        n: 3,
        title: "Approval & Aksi Nyata",
        text: "Tinjau dan setujui hasil rancangan sebelum agen mengekspor berkas, memublikasikan portofolio, atau mengirim email pitch.",
        icon: "/assets/509bb38a481f040e.svg",
    },
];

export default function Workflow() {
    return (
        <section id="alur-kerja" className="section container" aria-labelledby="alur-kerja-judul">
            <div className="flow-head">
                <p className="flow-intro">
                    Ubah keterampilan digitalmu menjadi layanan siap jual dalam tiga langkah terpandu.
                </p>
                <img className="flow-head-arrow" src="/assets/0b165b69fa14ca9d.png" alt="" aria-hidden="true" />
                <div className="flow-title">
                    <h2 id="alur-kerja-judul">Alur Kerja Utama</h2>
                    <p>3 Langkah</p>
                </div>
            </div>

            <ol className="flow-steps">
                {steps.map((s) => (
                    <li key={s.n} className={`step step--${s.n}`}>
                        <div className="step-card">
                            <span className="step-badge" aria-hidden="true">
                                #{s.n}
                            </span>
                            <img className="step-icon" src={s.icon} alt="" width={60} height={60} />
                            <h3 className="step-title">
                                <span className="sr-only">Langkah {s.n}: </span>
                                {s.title}
                            </h3>
                            <p className="step-text">{s.text}</p>
                        </div>
                        {s.n < 3 && (
                            <img
                                className={`flow-arrow flow-arrow--${s.n}`}
                                src="/assets/337ccb749d075920.png"
                                alt=""
                                aria-hidden="true"
                            />
                        )}
                    </li>
                ))}
            </ol>
        </section>
    );
}
