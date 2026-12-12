import { useToast } from "@components/toast/toastContext";
import { cn } from "@lib/cn";

interface DownloadPdfButtonProps {
  /** The sent form (assignment) to download */
  assignmentId: string;
  formName: string;
  /** From `useFormPdf()`, shared by the list so only one PDF is made at a time */
  busyId: string | null;
  download: (assignmentId: string) => Promise<string | null>;
  className?: string;
}

/** "Download PDF" on a form row: saves the form, with the answers once it's been submitted */
export default function DownloadPdfButton({ assignmentId, formName, busyId, download, className }: DownloadPdfButtonProps) {
  const toast = useToast();
  const busy = busyId === assignmentId;

  async function click() {
    const failure = await download(assignmentId);
    if (failure) toast(failure, "error");
  }

  return (
    <button
      type="button"
      onClick={click}
      disabled={busyId !== null}
      aria-label={`Download ${formName} as PDF`}
      className={cn("rounded-md border px-3 py-1.5 text-caption font-semibold text-ink hover:bg-hover disabled:opacity-60", className)}>
      {busy ? "Preparing…" : "Download PDF"}
    </button>
  );
}
