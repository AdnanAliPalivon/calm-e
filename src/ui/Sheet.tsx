import { useEffect, useRef, type ReactNode } from "react";

/** A bottom sheet on phones, a centred panel on wide screens. Escape or the scrim closes it. */
export function Sheet({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const back = useRef<Element | null>(null);
  // Keep the latest onClose without re-running the open effect on every render:
  // re-running it moved focus away from whatever field was being typed in.
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!open) return;
    back.current = document.activeElement;
    const t = window.setTimeout(() => { if (!ref.current?.contains(document.activeElement)) ref.current?.querySelector<HTMLElement>("button")?.focus(); }, 60);
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close.current(); };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("keydown", onKey);
      (back.current as HTMLElement | null)?.focus?.();
    };
  }, [open]);
  return (
    <>
      <div className={open ? "scrim open" : "scrim"} onClick={onClose} />
      <section ref={ref} className={open ? "sheet open" : "sheet"} role="dialog" aria-modal="true" aria-label={title} aria-hidden={!open} inert={!open}>
        <div className="grab" />
        <div className="bar">
          <span style={{ width: 64 }} />
          <h2>{title}</h2>
          <button type="button" className="text-btn press" onClick={onClose} style={{ width: 64, textAlign: "right" }}>Done</button>
        </div>
        <div className="body">{children}</div>
      </section>
    </>
  );
}

export function Stepper({ label, value, onDown, onUp }: { label: string; value: string; onDown: () => void; onUp: () => void }) {
  return (
    <div className="stepper">
      <span style={{ flex: 1 }}>{label}</span>
      <button type="button" className="press" onClick={onDown} aria-label={`${label} earlier`}>−</button>
      <span className="v" aria-live="polite">{value}</span>
      <button type="button" className="press" onClick={onUp} aria-label={`${label} later`}>+</button>
    </div>
  );
}
