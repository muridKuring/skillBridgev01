import {
    useCallback,
    useEffect,
    useMemo,
    useState,
    type ReactNode,
} from 'react';
import { useBlocker, type BlockerFunction } from 'react-router-dom';
import ApprovalModal from '../components/ui/ApprovalModal';
import { useBeforeUnloadGuard } from '../hooks/useBeforeUnloadGuard';
import {
    NavigationGuardStateContext,
    type LeaveGuardConfig,
} from './NavigationGuardStateContext';

/** Menahan navigasi internal React Router & refresh/tutup tab selama proses kritis berjalan. */
export function NavigationGuardProvider({ children }: { children: ReactNode }) {
    const [guards, setGuards] = useState<Record<string, LeaveGuardConfig>>({});

    const registerGuard = useCallback(
        (id: string, config: LeaveGuardConfig | null) => {
            setGuards((prev) => {
                if (!config) {
                    if (!(id in prev)) return prev;
                    const next = { ...prev };
                    delete next[id];
                    return next;
                }
                const existing = prev[id];
                if (
                    existing &&
                    existing.title === config.title &&
                    existing.description === config.description &&
                    existing.warning === config.warning
                ) {
                    return prev;
                }
                return { ...prev, [id]: config };
            });
        },
        [],
    );

    const activeGuard = useMemo<LeaveGuardConfig | null>(() => {
        const entries = Object.values(guards);
        return entries[0] ?? null;
    }, [guards]);

    const shouldBlock = useCallback<BlockerFunction>(
        ({ currentLocation, nextLocation }) =>
            activeGuard !== null &&
            (currentLocation.pathname !== nextLocation.pathname ||
                currentLocation.search !== nextLocation.search),
        [activeGuard],
    );

    const blocker = useBlocker(shouldBlock);

    useBeforeUnloadGuard(activeGuard !== null);

    useEffect(() => {
        if (!activeGuard && blocker.state === 'blocked') {
            blocker.reset();
        }
    }, [activeGuard, blocker]);

    const contextValue = useMemo(() => ({ registerGuard }), [registerGuard]);

    return (
        <NavigationGuardStateContext.Provider value={contextValue}>
            {children}
            <ApprovalModal
                open={blocker.state === 'blocked' && activeGuard !== null}
                tone="danger"
                title={activeGuard?.title ?? 'Proses masih berjalan'}
                description={
                    activeGuard?.description ??
                    'Ada proses penting yang sedang berlangsung di server.'
                }
                warning={activeGuard?.warning}
                cancelLabel="Tetap di Halaman"
                confirmLabel="Tetap Tinggalkan"
                onConfirm={() => {
                    if (blocker.state === 'blocked') {
                        blocker.proceed();
                    }
                }}
                onClose={() => {
                    if (blocker.state === 'blocked') {
                        blocker.reset();
                    }
                }}
            />
        </NavigationGuardStateContext.Provider>
    );
}