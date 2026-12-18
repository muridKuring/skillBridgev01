import { Link } from "react-router-dom";

export default function ActionResultPanel({ pending, to }: { pending: number; to: string }) {
  return (
    <section className="sp-card">
      <header className="sp-head"><h2>Hasil Aksi</h2></header>
      <div className="sp-body">
        <p>
          {pending > 0
            ? "Belum ada ekspor, publikasi, atau email. Menunggu persetujuanmu."
            : "Tidak ada aksi yang menunggu persetujuanmu."}
        </p>
        {pending > 0 && <span className="sp-badge sp-badge--red">{pending} Menunggu</span>}
        <hr />
        <Link to={to} className="sp-btn sp-btn--yellow">
          Buka Pusat Persetujuan <span className="sp-arrow" aria-hidden="true">→</span>
        </Link>
      </div>
    </section>
  );
}