import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApprovalNotifications } from '../../hooks/useApprovals';
import { useClickOutside } from '../../hooks/useClickOutside';
import { formatStamp } from '../../utils/formatDate';
import { Icon } from '../ui/Icons';
import { CARD } from '../ui/Styles';

interface TopbarProps {
  title: string;
  subtitle?: string;
  pending: number;
  onOpenMenu: () => void;
}

const today = () =>
  new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date());

export default function Topbar({
  title,
  subtitle,
  pending,
  onOpenMenu,
}: TopbarProps) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const bellRef = useClickOutside<HTMLDivElement>(close, open);
  const notifications = useApprovalNotifications();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, close]);

  return (
    <header
      className={`${CARD} sticky top-3 lg:top-4 z-30 mx-2 px-4 sm:px-5 py-3 flex items-center justify-between gap-3`}
    >
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Buka menu"
          className="lg:hidden w-9 h-9 shrink-0 flex items-center justify-center rounded-lg border-2 border-slate-900 bg-white cursor-pointer"
        >
          <Icon name="menu" className="w-5 h-5" />
        </button>
        <div className="min-w-0">
          <h1 className="text-lg sm:text-2xl font-extrabold tracking-tight text-slate-950 truncate">
            {title}
          </h1>
          {subtitle && (
            <p className="hidden sm:block text-xs text-slate-600 truncate">
              {subtitle}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <span className="hidden xl:inline-block rounded-full border-2 border-slate-900 bg-[#FAF6EE] px-3 py-1 text-xs font-bold text-slate-900 capitalize">
          {today()}
        </span>

        {pending > 0 && (
          <Link
            to="/approval-center"
            className="hidden sm:inline-flex items-center rounded-full border-2 border-slate-900 bg-[#FF2D20] px-3 py-1 text-xs font-bold text-slate-950 hover:-translate-y-0.5 transition-transform"
          >
            {pending} Perlu Aksi
          </Link>
        )}

        {/* Notifikasi riil dari ApprovalContext */}
        <div ref={bellRef} className="relative">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="approval-notifications-panel"
            aria-label={
              pending > 0
                ? `Notifikasi, ${pending} perlu aksi`
                : 'Notifikasi, tidak ada yang menunggu'
            }
            className="relative w-10 h-10 flex items-center justify-center rounded-lg border-2 border-slate-900 bg-white hover:bg-[#FFF7CC] cursor-pointer transition-colors"
          >
            <Icon name="bell" className="w-5 h-5" />
            {pending > 0 && (
              <span className="absolute -top-1.5 -right-1.5 w-5 h-5 flex items-center justify-center rounded-full border-2 border-slate-900 bg-[#FFD600] text-[10px] font-extrabold">
                {pending}
              </span>
            )}
          </button>

          {open && (
            <div
              id="approval-notifications-panel"
              className="sb-rise absolute right-0 mt-2 flex max-h-[min(70vh,32rem)] w-72 max-w-[85vw] flex-col overflow-hidden rounded-xl border-2 border-slate-900 bg-white shadow-[4px_4px_0px_#0f172a]"
            >
              <p className="shrink-0 border-b-2 border-slate-900 px-4 py-2.5 text-sm font-extrabold">
                Notifikasi
              </p>
              {notifications.length === 0 ? (
                <p className="px-4 py-5 text-center text-xs text-slate-600">
                  Belum ada pengajuan persetujuan atau hasil eksekusi.
                </p>
              ) : (
                <ul className="min-h-0 flex-1 divide-y divide-slate-200 overflow-y-auto overscroll-contain">
                  {notifications.map((n) => (
                    <li key={n.id}>
                      <Link
                        to={n.to}
                        onClick={close}
                        className="block px-4 py-2.5 hover:bg-[#FFF7CC] transition-colors"
                      >
                        <p className="text-sm font-bold text-slate-900 truncate">
                          {n.title}
                        </p>
                        <p className="text-xs text-slate-700 truncate">
                          {n.subtitle}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {formatStamp(n.time)}
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              <Link
                to="/approval-center"
                onClick={close}
                className="block shrink-0 border-t-2 border-slate-900 bg-[#FAF6EE] px-4 py-2.5 text-center text-xs font-extrabold transition-colors hover:bg-[#FFD600]"
              >
                Buka Pusat Persetujuan →
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}