import { useCallback, useState, type ReactNode } from 'react';
import { ToastContext, type ToastTone } from '../../context/ToastContext.tsx';
import Toast from './Toast';

type ToastNotice = { id: number; tone: ToastTone; message: string };

export default function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastNotice | null>(null);
  const showToast = useCallback((message: string, tone: ToastTone = 'success') => {
    setToast({ id: Date.now(), tone, message });
  }, []);
  const closeToast = useCallback(() => setToast(null), []);

  return (
    <ToastContext.Provider value={showToast}>
      {children}
      {toast && (
        <Toast
          key={toast.id}
          tone={toast.tone}
          message={toast.message}
          onClose={closeToast}
        />
      )}
    </ToastContext.Provider>
  );
}
