import { createContext, ReactNode, useCallback, useContext, useMemo, useRef, useState } from "react";
import "./toasts.css";

interface Toast {
  id: number;
  message: string;
  tone: "ok" | "error" | "info";
}

interface ToastApi {
  notify: (message: string, tone?: Toast["tone"]) => void;
}

const ToastContext = createContext<ToastApi>({ notify: () => undefined });

/** One polite live region for success/info, one assertive for errors (ARCH-002 §31). */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const next = useRef(1);

  const notify = useCallback((message: string, tone: Toast["tone"] = "ok") => {
    const id = next.current++;
    setToasts((t) => [...t.slice(-3), { id, message, tone }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tone === "error" ? 7000 : 4200);
  }, []);

  const api = useMemo(() => ({ notify }), [notify]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toasts" aria-live="polite" role="status">
        {toasts
          .filter((t) => t.tone !== "error")
          .map((t) => (
            <div key={t.id} className={`toast toast--${t.tone}`}>
              <span className="toast__dot" aria-hidden="true" />
              {t.message}
            </div>
          ))}
      </div>
      <div className="toasts toasts--errors" aria-live="assertive" role="alert">
        {toasts
          .filter((t) => t.tone === "error")
          .map((t) => (
            <div key={t.id} className="toast toast--error">
              <span className="toast__dot" aria-hidden="true" />
              {t.message}
            </div>
          ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  return useContext(ToastContext);
}
