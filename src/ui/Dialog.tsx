import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';

/**
 * Native modal dialog: the browser supplies the focus trap, Escape and focus return.
 * It stays mounted for a moment after closing so it can slide away.
 */
export function Dialog({
  open,
  onClose,
  label,
  className,
  style,
  children,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  className: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    else if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className={className}
      aria-label={label}
      style={style}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onKeyDown={(e) => {
        // Chrome skips `cancel` on a repeated Escape without a click in between.
        if (e.key === 'Escape') {
          e.preventDefault();
          onClose();
        }
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      {children}
    </dialog>
  );
}
