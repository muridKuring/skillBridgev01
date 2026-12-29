import { createContext } from 'react';

export interface LeaveGuardConfig {
    title: string;
    description: string;
    warning?: string;
}

export interface NavigationGuardContextValue {
    registerGuard: (id: string, config: LeaveGuardConfig | null) => void;
}

export const NavigationGuardStateContext =
    createContext<NavigationGuardContextValue | null>(null);