import { useEffect, useState, type ReactNode } from 'react';
import { usePendingApprovals } from '../../hooks/useApprovals';
import Sidebar from './SideBar';
import Topbar from './Topbar';

const STORAGE_KEY = 'sb_sidebar_collapsed';

function readCollapsed() {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

interface DashboardLayoutProps {
  title: string;
  subtitle?: string;
  /** @deprecated Diabaikan. Jumlah approval kini dibaca dari ApprovalContext. */
  pendingApprovals?: number;
  children: ReactNode;
}

export default function DashboardLayout({ title, subtitle, children }: DashboardLayoutProps) {
  const pendingApprovals = usePendingApprovals();
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [mobileOpen, setMobileOpen] = useState(false);

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    try {
      localStorage.setItem(STORAGE_KEY, next ? '1' : '0');
    } catch {
      /* abaikan jika storage tidak tersedia */
    }
  };

  // Esc menutup drawer mobile
  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMobileOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileOpen]);

  return (
    <div className="min-h-screen bg-[#FAF6EE] p-3 lg:p-4 flex gap-4">
      <a
        href="#konten-dashboard"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:border-2 focus:border-slate-900 focus:bg-[#FFD600] focus:px-4 focus:py-2 focus:text-sm focus:font-bold"
      >
        Lewati ke konten utama
      </a>

      {/* Sidebar desktop */}
      <aside
        className={`hidden lg:block shrink-0 sticky top-4 h-[calc(100vh-2rem)] transition-[width] duration-200 ${
          collapsed ? 'w-[92px]' : 'w-64'
        }`}
      >
        <Sidebar collapsed={collapsed} pending={pendingApprovals} onToggle={toggleCollapsed} />
      </aside>

      {/* Sidebar mobile (drawer) */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label="Tutup menu"
            onClick={() => setMobileOpen(false)}
            className="absolute inset-0 bg-slate-900/50"
          />
          <div className="relative h-full w-72 max-w-[85vw] p-3">
            <Sidebar
              mobile
              collapsed={false}
              pending={pendingApprovals}
              onToggle={() => setMobileOpen(false)}
              onNavigate={() => setMobileOpen(false)}
            />
          </div>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col gap-4">
        <Topbar title={title} subtitle={subtitle} pending={pendingApprovals} onOpenMenu={() => setMobileOpen(true)} />
        <main
          id="konten-dashboard"
          className="sb-page-transition flex w-full min-w-0 flex-col gap-4 px-2 pb-2 sm:px-3 lg:px-2"
        >
          {children}
        </main>
      </div>
    </div>
  );
}