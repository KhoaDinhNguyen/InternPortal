import { cn } from "@lib/cn";

interface ModalProps {
  onClose: () => void;
  children: React.ReactNode;
  /** Max width of the dialog; defaults to the wide size the dashboard panels use */
  widthClass?: string;
  /** Accessible name of the dialog, e.g. "Add a friend" */
  label?: string;
}

/** Centered dialog over a blurred backdrop; clicking the backdrop closes it */
export default function Modal({ onClose, children, widthClass = "max-w-3xl", label }: ModalProps) {
  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-100 flex items-center justify-center bg-slate-900/35 p-6 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        onClick={(e) => e.stopPropagation()}
        className={cn("flex max-h-full w-full flex-col overflow-hidden rounded-card border bg-surface shadow-2xl", widthClass)}>
        <div className="flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
