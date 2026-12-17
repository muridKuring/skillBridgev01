import { useRef } from "react";

export interface Version {
  version: number;
  note: string;
  date: string;
}

interface Props {
  versions: Version[]; // terbaru di urutan pertama
  onRestore: (version: number) => void;
}

export default function VersionHistory({ versions, onRestore }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const previous = versions[1];

  return (
    <section className="sp-card">
      <header className="sp-head"><h2>Riwayat Versi &amp; Audit Log</h2></header>
      <div className="sp-body">
        <ol className="sp-log">
          {versions.map((v, i) => (
            <li key={v.version} className={i === 0 ? "is-current" : undefined}>
              <span><strong>Rencana v{v.version}</strong> · {v.note} · {v.date}</span>
              {i === 0 && <span className="sp-badge sp-badge--yellow">Aktif</span>}
            </li>
          ))}
        </ol>
        <hr />
        {previous && (
          <button type="button" className="sp-btn" onClick={() => dialog.current?.showModal()}>
            Kembalikan ke v{previous.version}
          </button>
        )}
      </div>

      <dialog ref={dialog} className="sp-dialog" aria-labelledby="sp-dialog-title">
        {previous && (
          <>
            <h3 id="sp-dialog-title">Kembalikan ke v{previous.version}?</h3>
            <p>Isi v{previous.version} akan disalin menjadi versi baru. Riwayat lama tetap tersimpan.</p>
            <div className="sp-actions">
              <button type="button" className="sp-btn" onClick={() => dialog.current?.close()}>Batal</button>
              <button
                type="button"
                className="sp-btn sp-btn--yellow"
                onClick={() => { onRestore(previous.version); dialog.current?.close(); }}
              >
                Kembalikan
              </button>
            </div>
          </>
        )}
      </dialog>
    </section>
  );
}