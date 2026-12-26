import { useContext, useEffect } from 'react';
import { NavigationGuardStateContext } from '../context/NavigationGuardStateContext';

export interface LeaveGuardOptions {
    id: string;
    title: string;
    description: string;
    warning?: string;
}

/** Mendaftarkan guard navigasi internal & beforeunload ke NavigationGuardProvider. */
export function useLeaveGuard(active: boolean, options: LeaveGuardOptions) {
    const ctx = useContext(NavigationGuardStateContext);
    const registerGuard = ctx?.registerGuard;
    const { id, title, description, warning } = options;

    useEffect(() => {
        if (!registerGuard) return;
        if (!active) {
            registerGuard(id, null);
            return;
        }
        registerGuard(id, { title, description, warning });
        return () => {
            registerGuard(id, null);
        };
    }, [active, id, title, description, warning, registerGuard]);
}