import { useCallback, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import logoS from '../../assets/Logo_S.svg';
import { useToast } from '../../context/ToastContext.tsx';
import { useAuth } from '../../context/useAuth';
import { useClickOutside } from '../../hooks/useClickOutside';
import { Icon, type IconName } from '../ui/Icons';
import Modal from '../ui/Modal';
import { CARD } from '../ui/Styles';

const NAV: { to: string; label: string; icon: IconName; badge?: boolean }[] = [
  { to: '/dashboard', label: 'Beranda', icon: 'home' },
  { to: '/skill-profile', label: 'Profil Skill', icon: 'bars' },
  { to: '/ai-workspace', label: 'Ruang Kerja AI', icon: 'sparkle' },
  { to: '/opportunities', label: 'Peluang', icon: 'search' },
  { to: '/business-plan', label: 'Rencana Bisnis', icon: 'briefcase' },
  { to: '/asset-preview', label: 'Pratinjau Aset', icon: 'hexagon' },
  { to: '/approval-center', label: 'Persetujuan', icon: 'shield', badge: true },
  { to: '/saved-projects', label: 'Proyek Tersimpan', icon: 'briefcase' },
];

interface SidebarProps {
  collapsed: boolean;
  pending: number;
  onToggle: () => void;
  onNavigate?: () => void;
  /** true saat dipakai di drawer mobile (tombol tutup selalu tampil) */
  mobile?: boolean;
}

export default function Sidebar({ collapsed, pending, onToggle, onNavigate, mobile = false }: SidebarProps) {
  const { user, logout } = useAuth();
  const showToast = useToast();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [logoutPending, setLogoutPending] = useState(false);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const userRef = useClickOutside<HTMLDivElement>(closeMenu, menuOpen);

  const name = user?.fullName ?? 'Pengguna';
  const initials =
    name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join('') || 'U';

  const handleLogout = async () => {
    setLogoutPending(true);
    try {
      await logout();
      showToast('Berhasil keluar dari akun.', 'success');
      navigate('/login', { replace: true });
    } catch {
      showToast(
        'Anda belum berhasil keluar. Periksa koneksi lalu coba lagi.',
        'error',
      );
    } finally {
      setLogoutPending(false);
    }
  };

  return (
    <div className={`${CARD} h-full min-h-0 min-w-0 flex flex-col p-3`}>
      {/* Logo + tombol collapse */}
      <div className={`flex items-center gap-2 pb-3 border-b-2 border-slate-900 ${collapsed ? 'flex-col' : 'justify-between'}`}>
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-9 h-9 shrink-0 rounded-lg bg-[#FFD600] border-2 border-slate-900 flex items-center justify-center">
            <img src={logoS} alt="" aria-hidden="true" className="w-5 h-5" />
          </span>
          {!collapsed && <span className="text-lg font-extrabold tracking-tight text-slate-900 truncate">SkillBridge</span>}
        </div>
        <button
          type="button"
          onClick={onToggle}
          aria-label={mobile ? 'Tutup menu' : collapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
          className={`${mobile ? 'flex' : 'hidden lg:flex'} w-8 h-8 shrink-0 items-center justify-center rounded-lg border-2 border-slate-900 bg-white hover:bg-[#FFF7CC] cursor-pointer transition-colors`}
        >
          <Icon name="chevron" className={`h-4 w-4 shrink-0 overflow-visible transition-transform ${collapsed ? '-rotate-90' : 'rotate-90'}`} />
        </button>
      </div>

      {/* Navigasi */}
      <nav className="sidebar-nav mt-4 min-h-0 min-w-0 flex-1 space-y-1 overflow-y-auto overscroll-contain pr-1" aria-label="Navigasi utama">
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            title={collapsed ? item.label : undefined}
            className={({ isActive }) =>
              `group relative flex min-w-0 items-center gap-3 rounded-lg border-2 px-2.5 py-2.5 text-sm font-bold text-slate-900 transition-all duration-150 ${
                collapsed ? 'justify-center' : ''
              } ${
                isActive
                  ? 'bg-[#0A84FF] border-slate-900 shadow-[2px_2px_0px_#0f172a]'
                  : 'border-transparent hover:border-slate-900 hover:bg-[#FFF7CC]'
              }`
            }
          >
            <Icon name={item.icon} className="h-5 w-5 shrink-0 overflow-visible" />
            {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
            {item.badge && pending > 0 && (
              <span
                className={`flex items-center justify-center rounded-full border-2 border-slate-900 bg-[#FF2D20] text-[11px] font-extrabold text-slate-950 ${
                  collapsed ? 'absolute -top-1 -right-1 w-5 h-5' : 'w-6 h-6'
                }`}
              >
                {pending}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Kartu pengguna */}
      <div ref={userRef} className="relative mt-auto min-w-0 shrink-0 border-t-2 border-slate-900 pt-3">
        {menuOpen && (
          <div className="absolute bottom-full left-0 right-0 mb-2 rounded-xl border-2 border-slate-900 bg-white shadow-[3px_3px_0px_#0f172a] overflow-hidden sb-rise">
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setLogoutConfirmOpen(true);
              }}
              className="w-full flex items-center justify-center gap-2 px-3 py-2.5 text-sm font-bold text-red-700 hover:bg-red-50 cursor-pointer"
            >
              <Icon name="logout" className="h-4 w-4 shrink-0 overflow-visible" />
              {!collapsed && 'Keluar'}
            </button>
          </div>
        )}
        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          aria-label={`Menu akun ${name}`}
          className={`w-full flex items-center gap-2.5 rounded-xl border-2 border-slate-900 bg-[#FAF6EE] p-2 text-left cursor-pointer hover:bg-[#FFF7CC] transition-colors ${
            collapsed ? 'justify-center' : ''
          }`}
        >
          <span className="w-9 h-9 shrink-0 rounded-full bg-[#FFD600] border-2 border-slate-900 flex items-center justify-center text-xs font-extrabold text-slate-900">
            {initials}
          </span>
          {!collapsed && (
            <>
              <span className="flex-1 min-w-0 overflow-hidden">
                <span className="flex items-center gap-1.5">
                  <span className="text-sm font-extrabold text-slate-900 truncate">{name}</span>
                  {user?.isDemo && (
                    <span className="shrink-0 rounded border border-slate-900 bg-[#FFD600] px-1 text-[9px] font-extrabold">DEMO</span>
                  )}
                </span>
                <span className="block text-xs text-slate-600 truncate">{user?.educationStatus ?? 'Pelajar'}</span>
              </span>
              <Icon name="chevron" className={`h-4 w-4 shrink-0 overflow-visible transition-transform ${menuOpen ? 'rotate-180' : ''}`} />
            </>
          )}
        </button>
      </div>
      <Modal
        open={logoutConfirmOpen}
        tone="red"
        title="Keluar dari akun?"
        onClose={() => {
          if (!logoutPending) {
            setLogoutConfirmOpen(false);
          }
        }}
        footer={
          <>
            <button
              type="button"
              disabled={logoutPending}
              onClick={() => {
                setLogoutConfirmOpen(false);
              }}
              className="rounded-lg border-2 border-slate-900 bg-white px-4 py-2 text-sm font-bold text-slate-900 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={logoutPending}
              onClick={handleLogout}
              className="rounded-lg border-2 border-slate-900 bg-[#FF2D20] px-4 py-2 text-sm font-bold text-white shadow-[2px_2px_0px_#0f172a] transition-all hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {logoutPending ? 'Sedang keluar...' : 'Ya, keluar'}
            </button>
          </>
        }
      >
        <p>Anda yakin ingin mengakhiri sesi SkillBridge?</p>
      </Modal>
    </div>
  );
}