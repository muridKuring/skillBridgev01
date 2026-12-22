import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/useAuth';
import { getSafeRedirectTarget } from '../../utils/authRedirect';

export default function GuestRoute({ children }: { children: ReactNode }) {
    const { user, loading } = useAuth();
    const location = useLocation();

    if (loading) {
        return (
            <div className="grid min-h-screen place-items-center bg-[#FAF6EE] p-4">
                <div
                    role="status"
                    className="rounded-2xl border-2 border-slate-900 bg-white px-6 py-4 text-sm font-extrabold text-slate-950 shadow-[4px_4px_0px_#0f172a]"
                >
                    Memuat sesi...
                </div>
            </div>
        );
    }

    if (user) {
        return <Navigate to={getSafeRedirectTarget(location.state)} replace />;
    }

    return children;
}