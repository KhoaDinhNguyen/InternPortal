import { isDateKey } from "../hoursLog/utils";
import { STATUS_META } from "../requests/utils";
import type {
  AssignmentStatus,
  FormAnswers,
  FormField,
  FormStatement,
  FormTemplate,
  FormVariable,
  FormRecipient,
  FormVariableValues,
} from "./types";

/** {{name}} always means the awardee's name, so no variable can use it */
export const NAME_PLACEHOLDER = "name";

/**
 * Fills {{name}} with `name` and each {{key}} with its variable value (keys match
 * without regard to case). Unknown placeholders are left as they are.
 */
export function fillPlaceholders(text: string, values: FormVariableValues, name: string) {
  const lower = new Map(Object.entries(values).map(([k, v]) => [k.toLowerCase(), v]));
  return text.replace(/\{\{\s*([\w-]+)\s*\}\}/g, (match, key: string) => {
    const k = key.toLowerCase();
    if (k === NAME_PLACEHOLDER) return name;
    return lower.get(k) ?? match;
  });
}

/** Values for an admin preview of a template: each variable shows as [Its label] */
export const previewValues = (form: Pick<FormTemplate, "variables">): FormVariableValues =>
  Object.fromEntries(form.variables.map((v) => [v.key, `[${v.label || v.key}]`]));

/** A placeholder key made from a label: "Award name" → "award_name" */
export function variableKey(label: string) {
  const key = label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return /^\d/.test(key) ? `v_${key}` : key;
}

/** Why one answer is invalid (a required field left blank), or null; every field is free text */
export function fieldError(field: FormField, raw: string | undefined): string | null {
  return field.required && !(raw ?? "").trim() ? `${field.label} is required` : null;
}

/** Why one variable value is invalid, or null */
export function variableError(variable: FormVariable, raw: string | undefined): string | null {
  const value = (raw ?? "").trim();
  const label = variable.label || variable.key;
  if (!value) return variable.required ? `${label} is required` : null;
  if (variable.type === "date" && !isDateKey(value)) return `${label} must be a date`;
  if (variable.type === "dropdown" && !variable.options.includes(value)) return `Choose one of the options for ${label}`;
  return null;
}

/** Every problem with the variable values chosen when sending a form (empty when it can be sent) */
export function variableValueErrors(form: Pick<FormTemplate, "variables">, values: FormVariableValues): string[] {
  return form.variables.map((v) => variableError(v, values[v.key])).filter((e): e is string => !!e);
}

/** A typed "Firstname Lastname": at least two words */
export const isSignature = (raw: string) => raw.trim().split(/\s+/).length >= 2;

/** Every problem with a submission, in form order (empty when it can be sent) */
export function answersErrors(form: Pick<FormTemplate, "fields" | "statements">, answers: FormAnswers): string[] {
  const errors = form.fields.map((f) => fieldError(f, answers.values[f.id])).filter((e): e is string => !!e);
  const missing = form.statements.filter((s) => s.required && !answers.accepted[s.id]).length;
  if (missing) errors.push(`Tick the ${missing} required statement${missing === 1 ? "" : "s"}`);
  if (!isSignature(answers.signature)) errors.push("Sign with your full name (Firstname Lastname)");
  return errors;
}

/** Dropdown choices without blanks or repeats */
export const cleanOptions = (options: string[]) => [...new Set(options.map((o) => o.trim()).filter(Boolean))];

/** Problems with a template's variables */
function variableErrors(variables: FormVariable[]): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();

  for (const v of variables) {
    const key = v.key.trim().toLowerCase();
    if (!v.label.trim()) errors.push("Every variable needs a label");
    else if (!/^[a-z][a-z0-9_]*$/.test(key)) errors.push(`The placeholder for ${v.label.trim()} must start with a letter and use only letters, numbers and _`);
    else if (key === NAME_PLACEHOLDER) errors.push("{{name}} is the awardee's name; give the variable another placeholder");
    else if (seen.has(key)) errors.push(`Two variables use {{${key}}}`);
    if (v.type === "dropdown" && cleanOptions(v.options).length === 0) errors.push(`Add at least one option to ${v.label.trim() || "the dropdown"}`);
    seen.add(key);
  }
  return errors;
}

/** Problems with a template before an admin can save it */
export function templateErrors(form: Pick<FormTemplate, "name" | "variables" | "fields" | "statements">): string[] {
  const errors: string[] = [];
  if (!form.name.trim()) errors.push("Give the form a name");
  errors.push(...variableErrors(form.variables));
  if (form.fields.some((f) => !f.label.trim())) errors.push("Every field needs a label");
  if (form.statements.some((s) => !s.text.trim())) errors.push("Every statement needs text");
  if (form.fields.length + form.statements.length === 0) errors.push("Add at least one field or statement");
  return errors;
}

const newId = (prefix: string) => `${prefix}-${crypto.randomUUID().slice(0, 8)}`;

export const blankField = (): FormField => ({ id: newId("f"), label: "", required: true });
export const blankStatement = (): FormStatement => ({ id: newId("s"), text: "", required: true });
export const blankVariable = (): FormVariable => ({ id: newId("v"), key: "", label: "", type: "text", options: [], required: true });

/** `items` with the entry at `index` moved one place up (-1) or down (1) */
export function move<T>(items: T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction;
  if (target < 0 || target >= items.length) return items;
  const next = [...items];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

/** Label and pill classes for where a sent form is */
export const ASSIGNMENT_STATUS_META: Record<AssignmentStatus, { label: string; className: string }> = {
  not_submitted: { label: "NOT SUBMITTED", className: "bg-neutral-100 text-muted" },
  ...STATUS_META,
};

/** Recipients whose name or email contains `name`, holding `titleId` ("" = any title) */
export function filterRecipients(users: FormRecipient[], name: string, titleId: string) {
  const q = name.trim().toLowerCase();
  return users.filter(
    (u) => (!titleId || u.titleId === titleId) && (!q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)),
  );
}

/** Sent forms whose user (name or email) or template name contains `query` */
export function filterAssignments<T extends { userName: string; userEmail: string; template: { name: string } }>(rows: T[], query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return rows;
  return rows.filter((r) => [r.userName, r.userEmail, r.template.name].some((s) => s.toLowerCase().includes(q)));
}

/** Still to be filled in by the user: never sent, or sent back by an admin */
export const needsCompleting = (status: AssignmentStatus) => status === "not_submitted" || status === "rejected";
