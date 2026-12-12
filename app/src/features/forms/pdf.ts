import type { FormForMe } from "../../lib/formsApi";
import { longDate } from "../hoursLog/utils";
import { formatDate } from "../requests/utils";
import { ASSIGNMENT_STATUS_META, fillPlaceholders } from "./utils";

/** Everything printed on a form's PDF, already worded (no placeholders left) */
export interface FormPdfContent {
  fileName: string;
  heading: string;
  subheading: string;
  /** "For Maya Rivera (maya@portal.com)" */
  recipient: string;
  /** "Submitted Jul 3, 2026 · APPROVED", or "Not completed yet" */
  status: string;
  message: string;
  variables: { label: string; value: string }[];
  fields: { label: string; value: string }[];
  /** `accepted` null: not answered yet (a blank copy) */
  statements: { text: string; required: boolean; accepted: boolean | null }[];
  signatureNote: string;
  /** "" on a blank copy */
  signature: string;
  signedOn: string;
}

/** "2026 Still Our Children – Winner - Maya Rivera.pdf", without characters file systems reject */
export function pdfFileName(formName: string, person: string) {
  const base = [formName, person].filter(Boolean).join(" - ");
  return `${base.replace(/[\\/:*?"<>|]+/g, "").replace(/\s+/g, " ").trim() || "form"}.pdf`;
}

/**
 * What a sent form's PDF shows:
 * - Submitted (pending, approved or not approved): the wording the person signed, their
 *   answers, the statements they ticked and their signature
 * - Not submitted yet: a blank copy of the form with the admin's values filled in
 */
export function formPdfContent(data: FormForMe): FormPdfContent {
  const name = data.recipient?.name ?? "";
  const recipient = data.recipient ? `For ${data.recipient.name} (${data.recipient.email})` : "";
  const { submission } = data;

  if (submission) {
    const f = submission.form;
    return {
      fileName: pdfFileName(f.formName, name),
      heading: f.heading || f.formName,
      subheading: f.subheading ?? "",
      recipient,
      status: `Submitted ${formatDate(submission.submittedAt)} · ${ASSIGNMENT_STATUS_META[submission.status].label}`,
      message: f.header,
      variables: f.variables ?? [],
      fields: f.fields.map((x) => ({ label: x.label, value: x.value })),
      statements: f.statements.map((s) => ({ text: s.text, required: s.required, accepted: s.accepted })),
      signatureNote: f.signatureNote,
      signature: f.signature,
      signedOn: longDate(f.signedOn),
    };
  }

  const { form, values } = data;
  const fill = (text: string) => fillPlaceholders(text, values, name);
  return {
    fileName: pdfFileName(form.name, name),
    heading: fill(form.heading) || form.name,
    subheading: fill(form.subheading),
    recipient,
    status: "Not completed yet",
    message: fill(form.message),
    variables: form.variables.map((v) => ({ label: v.label, value: values[v.key] || "—" })),
    fields: form.fields.map((x) => ({ label: x.label, value: "" })),
    statements: form.statements.map((s) => ({ text: fill(s.text), required: s.required, accepted: null })),
    signatureNote: form.signatureNote,
    signature: "",
    signedOn: "",
  };
}

/* ---------- Layout (jsPDF, loaded the first time someone downloads) ---------- */

const PAGE_MARGIN = 56; // pt (A4 is 595 × 842)
const INK: [number, number, number] = [26, 26, 26];
const MUTED: [number, number, number] = [74, 107, 138];
const BRAND: [number, number, number] = [43, 108, 176];

/** Builds the PDF in the browser and saves it as `content.fileName` */
export async function downloadFormPdf(content: FormPdfContent) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const width = pageWidth - PAGE_MARGIN * 2;
  let y = PAGE_MARGIN;

  /** Starts a new page when the next `height` points don't fit */
  const room = (height: number) => {
    if (y + height <= pageHeight - PAGE_MARGIN) return;
    doc.addPage();
    y = PAGE_MARGIN;
  };

  /** Wrapped text, page breaks included; moves `y` down past it */
  const text = (value: string, opts: { size?: number; bold?: boolean; italic?: boolean; color?: [number, number, number]; align?: "left" | "center"; indent?: number; gap?: number } = {}) => {
    const { size = 11, bold = false, italic = false, color = INK, align = "left", indent = 0, gap = 6 } = opts;
    doc.setFont("helvetica", bold && italic ? "bolditalic" : bold ? "bold" : italic ? "italic" : "normal");
    doc.setFontSize(size);
    doc.setTextColor(...color);
    const lineHeight = size * 1.35;
    const lines: string[] = doc.splitTextToSize(value, width - indent);
    for (const line of lines) {
      room(lineHeight);
      doc.text(line, align === "center" ? pageWidth / 2 : PAGE_MARGIN + indent, y + size, { align });
      y += lineHeight;
    }
    y += gap;
  };

  const sectionTitle = (title: string) => {
    room(40);
    y += 8;
    text(title, { size: 12, bold: true, color: BRAND, gap: 4 });
    doc.setDrawColor(...BRAND);
    doc.line(PAGE_MARGIN, y, PAGE_MARGIN + width, y);
    y += 10;
  };

  // Header
  text("Lalaforever Inc.", { size: 10, bold: true, color: BRAND, align: "center", gap: 4 });
  text(content.heading, { size: 18, bold: true, align: "center", gap: 2 });
  if (content.subheading) text(content.subheading, { size: 13, align: "center", gap: 2 });
  if (content.recipient) text(content.recipient, { size: 10, color: MUTED, align: "center", gap: 2 });
  text(content.status, { size: 10, color: MUTED, align: "center", gap: 14 });

  if (content.message) text(content.message, { gap: 10 });

  if (content.variables.length) {
    sectionTitle("Details");
    for (const v of content.variables) text(`${v.label}: ${v.value || "—"}`, { gap: 3 });
  }

  if (content.fields.length) {
    sectionTitle("Your information");
    for (const f of content.fields) {
      text(f.label, { size: 9, bold: true, color: MUTED, gap: 1 });
      if (f.value) text(f.value, { gap: 8 });
      else {
        // A line to write on
        room(24);
        y += 18;
        doc.setDrawColor(...MUTED);
        doc.line(PAGE_MARGIN, y, PAGE_MARGIN + width, y);
        y += 10;
      }
    }
  }

  if (content.statements.length) {
    sectionTitle("Statements");
    for (const s of content.statements) {
      const mark = s.accepted === null ? "[  ]" : s.accepted ? "[x]" : "[  ]";
      const suffix = s.required ? "" : " (optional)";
      const lead = s.accepted === null ? "" : s.accepted ? "Agreed: " : "Not agreed: ";
      text(`${mark}  ${lead}${s.text}${suffix}`, { gap: 6 });
    }
  }

  sectionTitle("Signature");
  if (content.signatureNote) text(content.signatureNote, { size: 10, gap: 10 });
  if (content.signature) {
    text(content.signature, { size: 14, bold: true, italic: true, gap: 2 });
    text(`Signed ${content.signedOn}`, { size: 10, color: MUTED });
  } else {
    room(50);
    y += 28;
    doc.setDrawColor(...MUTED);
    doc.line(PAGE_MARGIN, y, PAGE_MARGIN + width * 0.6, y);
    doc.line(PAGE_MARGIN + width * 0.7, y, PAGE_MARGIN + width, y);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(...MUTED);
    doc.text("Signature", PAGE_MARGIN, y + 12);
    doc.text("Date", PAGE_MARGIN + width * 0.7, y + 12);
    y += 20;
  }

  doc.save(content.fileName);
}
