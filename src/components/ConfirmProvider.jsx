import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';

const ConfirmContext = createContext(null);

export function useConfirm() {
  const context = useContext(ConfirmContext);

  if (!context) {
    throw new Error('useConfirm must be used inside ConfirmProvider');
  }

  return context;
}

export default function ConfirmProvider({ children }) {
  const [dialog, setDialog] = useState(null);
  const resolver = useRef(null);

  const close = useCallback((result) => {
    if (resolver.current) {
      resolver.current(result);
      resolver.current = null;
    }

    setDialog(null);
  }, []);

  const confirm = useCallback((options = {}) => {
    if (resolver.current) {
      resolver.current(false);
      resolver.current = null;
    }

    return new Promise((resolve) => {
      resolver.current = resolve;

      setDialog({
        title: options.title || 'Are you sure?',
        message: options.message || 'Please confirm that you want to continue.',
        confirmText: options.confirmText || 'Confirm',
        cancelText: options.cancelText || 'Cancel',
        danger: options.danger ?? false,
      });
    });
  }, []);

  useEffect(() => {
    if (!dialog) return;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') close(false);
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [dialog, close]);

  useEffect(() => {
    return () => {
      if (resolver.current) resolver.current(false);
    };
  }, []);

  return (
    <ConfirmContext.Provider value={{ confirm }}>
      {children}

      {dialog && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) close(false);
          }}
          role="presentation"
        >
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="pdt-confirm-title"
            aria-describedby="pdt-confirm-message"
            className="w-full max-w-sm rounded-3xl border border-white/70 bg-white p-5 text-slate-900 shadow-[0_24px_60px_-16px_rgba(91,75,214,0.35)]"
          >
            <div className="mb-4 flex items-start justify-between">
              <div
                className={`flex h-11 w-11 items-center justify-center rounded-2xl ${
                  dialog.danger
                    ? 'bg-rose-100 text-rose-600'
                    : 'bg-violet-100 text-violet-600'
                }`}
              >
                <AlertTriangle size={22} />
              </div>

              <button
                type="button"
                onClick={() => close(false)}
                aria-label="Close confirmation"
                className="rounded-lg p-2 text-slate-400 transition hover:bg-violet-50 hover:text-slate-700"
              >
                <X size={18} />
              </button>
            </div>

            <h2
              id="pdt-confirm-title"
              className="text-lg font-semibold text-slate-900"
            >
              {dialog.title}
            </h2>

            <p
              id="pdt-confirm-message"
              className="mt-2 text-sm leading-6 text-slate-500"
            >
              {dialog.message}
            </p>

            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={() => close(false)}
                className="flex-1 rounded-full border border-violet-100 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-violet-50"
              >
                {dialog.cancelText}
              </button>

              <button
                type="button"
                onClick={() => close(true)}
                className={`flex-1 rounded-full px-4 py-3 text-sm font-semibold text-white transition ${
                  dialog.danger
                    ? 'bg-gradient-to-r from-rose-500 to-orange-500 shadow-lg shadow-rose-500/25 hover:brightness-105'
                    : 'bg-gradient-to-r from-[#8B7CF6] to-[#5B4BD6] shadow-lg shadow-violet-500/25 hover:brightness-105'
                }`}
              >
                {dialog.confirmText}
              </button>
            </div>
          </section>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}
