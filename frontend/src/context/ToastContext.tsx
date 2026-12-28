import { createContext, useContext } from 'react';

export type ToastTone = 'success' | 'error' | 'info';
export type ShowToast = (message: string, tone?: ToastTone) => void;

export const ToastContext = createContext<ShowToast | null>(null);

export function useToast() {
  const showToast = useContext(ToastContext);
  if (!showToast) {
    throw new Error('useToast harus digunakan di dalam ToastProvider.');
  }
  return showToast;
}
