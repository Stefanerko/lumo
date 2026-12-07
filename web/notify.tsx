import { useEffect, useRef, useState } from "react";

/**
 * In-app notifications. Replaces the browser's alert() and confirm() boxes with
 * toasts and a confirmation dialog that match the app, and works the same in
 * the desktop window and in a browser tab.
 */

export type ToastKind = "success" | "error" | "info" | "warning";
interface ToastItem { id: number; kind: ToastKind; title: string; detail: string; }
interface ConfirmState { message: string; danger: boolean; resolve: (ok: boolean) => void; }

let nextId = 1;
let toasts: ToastItem[] = [];
let confirms: ConfirmState[] = [];
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((fn) => fn());

function split(message: string): { title: string; detail: string } {
  const [first = "", ...rest] = String(message).trim().split("\n");
  return { title: first, detail: rest.join("\n").trim() };
}

/** Looks at the wording to pick the right colour when the caller did not say. */
function guessKind(message: string): ToastKind {
  if (/\b(could not|cannot|can't|failed|error|invalid|unsafe|rejected|not allowed|denied|unavailable)\b/i.test(message)) return "error";
  if (/\b(issue|warning|skipped|stripped|ignored)\b/i.test(message)) return "warning";
  if (/\b(imported|saved|created|copied|deleted|restored|updated|done)\b/i.test(message)) return "success";
  return "info";
}

export function toast(message: string, kind?: ToastKind): void {
  const { title, detail } = split(message);
  if (!title) return;
  const item: ToastItem = { id: nextId++, kind: kind ?? guessKind(message), title, detail };
  toasts = [...toasts.slice(-3), item];
  emit();
  const ms = item.kind === "error" || item.kind === "warning" || detail ? 9000 : 4500;
  setTimeout(() => dismiss(item.id), ms);
}

function dismiss(id: number): void {
  if (!toasts.some((item) => item.id === id)) return;
  toasts = toasts.filter((item) => item.id !== id);
  emit();
}

const DANGEROUS = /\b(delet|permanent|cannot be undone|new identity|reset|disconnect|stop working|remove)/i;

/** Asks the user to confirm; resolves true on OK and false on Cancel, Escape or a click outside. */
export function confirmDialog(message: string, options?: { danger?: boolean }): Promise<boolean> {
  return new Promise((resolve) => {
    confirms = [...confirms, { message: String(message), danger: options?.danger ?? DANGEROUS.test(message), resolve }];
    emit();
  });
}

function answer(state: ConfirmState, ok: boolean): void {
  confirms = confirms.filter((item) => item !== state);
  emit();
  state.resolve(ok);
}

// Any native box that slips through still ends up as an in-app toast.
if (typeof window !== "undefined") {
  window.alert = (message?: unknown) => toast(String(message ?? ""));
}

function useStore(): void {
  const [, force] = useState(0);
  useEffect(() => {
    const fn = () => force((n) => n + 1);
    listeners.add(fn);
    return () => { listeners.delete(fn); };
  }, []);
}

const ICONS: Record<ToastKind, string> = {
  success: "M5 12.5l4.5 4.5L19 7.5",
  error: "M12 8v5m0 3.5v.01M10.3 3.9L2.8 17a2 2 0 001.7 3h15a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z",
  warning: "M12 8v5m0 3.5v.01M10.3 3.9L2.8 17a2 2 0 001.7 3h15a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z",
  info: "M12 11v5m0-8.5v.01M12 21a9 9 0 100-18 9 9 0 000 18z",
};

export function NotifyHost() {
  useStore();
  const current = confirms[0];
  const okRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!current) return;
    okRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); answer(current, false); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [current]);
  return <>
    <div className="lumo-toasts" role="region" aria-live="polite" aria-label="Notifications">
      {toasts.map((item) => (
        <div key={item.id} className={`lumo-toast ${item.kind}`} role={item.kind === "error" ? "alert" : "status"}>
          <svg className="lumo-toast-icon" viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[item.kind]} /></svg>
          <div className="lumo-toast-body">
            <strong>{item.title}</strong>
            {item.detail && <p>{item.detail}</p>}
          </div>
          <button type="button" className="lumo-toast-close" aria-label="Dismiss" onClick={() => dismiss(item.id)}>×</button>
        </div>
      ))}
    </div>
    {current && (
      <div className="lumo-confirm-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) answer(current, false); }}>
        <div className="lumo-confirm" role="alertdialog" aria-modal="true" aria-label="Confirm">
          <p>{current.message}</p>
          <div className="lumo-confirm-actions">
            <button type="button" className="btn" onClick={() => answer(current, false)}>Cancel</button>
            <button type="button" ref={okRef} className={`btn ${current.danger ? "danger-fill" : "primary"}`} onClick={() => answer(current, true)}>
              {current.danger ? "Confirm" : "OK"}
            </button>
          </div>
        </div>
      </div>
    )}
  </>;
}
