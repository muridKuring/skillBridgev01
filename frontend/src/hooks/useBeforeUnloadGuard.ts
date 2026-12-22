import { useEffect } from 'react';

/**
* Menampilkan peringatan bawaan browser saat pengguna mencoba refresh,
* menutup tab, atau berpindah ke URL eksternal selama proses penting berjalan.
* Catatan: tidak menahan navigasi internal <Link> React Router.
*/
export function useBeforeUnloadGuard(active: boolean) {
    useEffect(() => {
        if (!active) return;

        const handleBeforeUnload = (event: BeforeUnloadEvent) => {
            event.preventDefault();
            // Kompatibilitas lintas browser (termasuk Chrome/Edge)
            event.returnValue = '';
        };

        window.addEventListener('beforeunload', handleBeforeUnload);
        return () => {
            window.removeEventListener('beforeunload', handleBeforeUnload);
        };
    }, [active]);
}