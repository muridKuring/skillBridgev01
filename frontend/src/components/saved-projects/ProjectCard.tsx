import { Link } from "react-router-dom";

export interface ProjectCardProps {
  title: string;
  badge: string;
  description: string;
  to: string;
  tone: "yellow" | "blue" | "white";
}

export default function ProjectCard({ title, badge, description, to, tone }: ProjectCardProps) {
  return (
    <article className="sp-card sp-project">
      <header className={`sp-head sp-head--${tone}`}>
        <h2>{title}</h2>
        {/* key membuat badge "pop" lagi saat versinya berubah */}
        <span key={badge} className={`sp-badge${tone === "white" ? " sp-badge--yellow" : ""}`}>{badge}</span>
      </header>
      <div className="sp-body">
        <p>{description}</p>
        <hr />
        {/* area klik link ini melebar ke seluruh kartu */}
        <Link to={to} className="sp-btn sp-btn--stretch" aria-label={`Lihat ${title}`}>
          Lihat <span className="sp-arrow" aria-hidden="true">→</span>
        </Link>
      </div>
    </article>
  );
}