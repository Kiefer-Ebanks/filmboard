// File: Sheet.tsx
// A panel for quick edits and choices that opens over the current screen:
// it slides up from the bottom on a phone (a "bottom sheet") and shows as a
// centred box on desktop. The plan uses these instead of new pages, so you
// never lose your place.
//
// It's built on the browser's own <dialog> element, which handles the dimmed
// backdrop, the Escape key, and keeping keyboard focus inside the panel.
//
// Usage:
//   <Sheet open={isOpen} onClose={() => setOpen(false)} title="New note">
//     ...content...
//   </Sheet>

import { useEffect, useRef, type ReactNode } from "react";

type SheetProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
};

export default function Sheet({ open, onClose, title, children }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null);

  // Open or close the real <dialog> whenever the `open` prop changes.
  // showModal() is what gives the backdrop and traps focus inside.
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-label={title}
      // "close" fires on Escape and on dialog.close(); tell the parent so its state matches.
      onClose={onClose}
      // A click whose target is the <dialog> itself landed on the backdrop
      // (the panel's content is inside .sheet-body), so close the sheet.
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
    >
      <div className="sheet-body">
        <div className="sheet-header">
          <h2 className="sheet-title">{title}</h2>
          <button type="button" className="button icon-button" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </div>
        {/* Only render the content while open, so forms start fresh each time */}
        {open ? children : null}
      </div>
    </dialog>
  );
}
