import React, { createContext, useCallback, useContext, useRef, useState } from 'react';

interface ToastContextValue {
  showToast: (message: string) => void;
}

const ToastContext = createContext<ToastContextValue>({
  showToast: () => {},
});

export const useToast = () => useContext(ToastContext);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string) => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }
    setToastMessage(message);
    timerRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 3600);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {toastMessage && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-32px)] max-w-[390px] pointer-events-none">
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-auto bg-[#382F27] text-[#FFF8E9] border-[2.5px] border-[#FFF8E9] shadow-[0_4px_0_rgba(56,47,39,0.35)] rounded-[16px] px-4 py-3 text-[14px] font-bold text-center leading-snug"
          >
            {toastMessage}
          </div>
        </div>
      )}
    </ToastContext.Provider>
  );
};
