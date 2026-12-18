const mission = [
    "Bantu talenta mengenali keahlian yang bisa ditawarkan.",
    "Gunakan riset pasar untuk memperjelas kebutuhan pelanggan.",
    "Permudah penyusunan penawaran tanpa mengambil alih keputusan.",
];

export default function VisionMission() {
    return (
        <section className="section container" aria-labelledby="visi-misi">
            <h2 id="visi-misi" className="h2 h2--body">
                Visi &amp; Misi
            </h2>

            <div className="vm-stack">
                <article className="vm-card vm-card--visi">
                    <h3 className="vm-title">Visi</h3>
                    <p className="vm-sub">Masa depan yang ingin kami bangun</p>
                    <div className="vm-rule" />
                    <p className="vm-text">
                        Kami ingin setiap talenta digital bisa mengubah keahliannya menjadi layanan yang bernilai dan
                        membangun usaha secara mandiri.
                    </p>
                </article>

                <article className="vm-card vm-card--misi">
                    <h3 className="vm-title">Misi</h3>
                    <p className="vm-sub">Tiga langkah untuk mewujudkannya</p>
                    <div className="vm-rule" />
                    <ol className="vm-list">
                        {mission.map((item, i) => (
                            <li key={item}>
                                <b>{String(i + 1).padStart(2, "0")}</b>
                                <span>{item}</span>
                            </li>
                        ))}
                    </ol>
                </article>
            </div>
        </section>
    );
}
