import type {
  AssignmentRow,
  AssignmentStatus,
  FormAnswers,
  FormAssignment,
  FormField,
  FormRecipient,
  FormStatement,
  FormTemplate,
  FormVariable,
  FormVariableValues,
} from "../features/forms/types";
import { cleanOptions, previewValues, templateErrors } from "../features/forms/utils";
import type { AwardFormRequest } from "../features/requests/types";
import { NOT_SIGNED_IN, dbError, fail, fromJson, myId, type Result, toJson } from "./db";
import type { Database } from "./database.types";
import { loadPeople, nameOf, type Person } from "./directory";
import { changed } from "./live";
import { toRequest } from "./requestsApi";
import { supabaseClient } from "./supabaseClient";

type TemplateRow = Database["public"]["Tables"]["form_templates"]["Row"];
type AssignmentDbRow = Database["public"]["Tables"]["form_assignments"]["Row"];

const adminOnly = () => fail("Only admins can manage forms", 403);

const toTemplate = (f: TemplateRow): FormTemplate => ({
  id: f.id,
  name: f.name,
  heading: f.heading,
  subheading: f.subheading,
  message: f.message,
  variables: fromJson<FormVariable[]>(f.variables),
  fields: fromJson<FormField[]>(f.fields),
  statements: fromJson<FormStatement[]>(f.statements),
  signatureNote: f.signature_note,
  updatedAt: f.updated_at,
});

const toAssignment = (a: AssignmentDbRow, people: Map<string, Person>): FormAssignment => ({
  id: a.id,
  template: fromJson<FormTemplate>(a.template),
  values: fromJson<FormVariableValues>(a.variable_values),
  userId: a.user_id,
  userName: nameOf(people, a.user_id),
  userEmail: people.get(a.user_id)?.email ?? "",
  assignedAt: a.assigned_at,
  assignedByName: nameOf(people, a.assigned_by, "Admin"),
});

async function isAdmin() {
  const meId = await myId();
  if (!meId) return false;
  return (await loadPeople()).get(meId)?.role === "admin";
}

/** Form submissions (requests) for some sent forms, newest first */
async function submissionsFor(assignmentIds: string[]) {
  if (assignmentIds.length === 0) return [];
  const { data } = await supabaseClient
    .from("requests")
    .select("*")
    .eq("type", "form")
    .in("assignment_id", assignmentIds)
    .order("submitted_at", { ascending: false });
  return data ?? [];
}

/** Sent forms with their latest submission's status (or "not_submitted"), newest first */
async function withStatus(rows: AssignmentDbRow[]): Promise<AssignmentRow[]> {
  const [people, submissions] = await Promise.all([loadPeople(), submissionsFor(rows.map((r) => r.id))]);
  return rows
    .map((a) => {
      const latest = submissions.find((s) => s.assignment_id === a.id);
      return {
        ...toAssignment(a, people),
        status: (latest?.status ?? "not_submitted") as AssignmentStatus,
        submittedAt: latest?.submitted_at,
      };
    })
    .sort((a, b) => b.assignedAt.localeCompare(a.assignedAt));
}

/** Fields an admin edits; id is omitted for a new form */
export type FormDraft = Omit<FormTemplate, "id" | "updatedAt"> & { id?: string };

/** Admin only: every award form template, sorted by name */
async function listForms(): Promise<Result<FormTemplate[]>> {
  if (!(await isAdmin())) return { data: [], error: adminOnly() };
  const { data, error } = await supabaseClient.from("form_templates").select("*").order("name");
  if (error) return { data: [], error: dbError(error) };
  return { data: (data ?? []).map(toTemplate), error: null };
}

/** Admin only: creates or updates a template. Forms already sent keep the copy they were sent with. */
async function saveForm(draft: FormDraft): Promise<Result<FormTemplate | null>> {
  const meId = await myId();
  if (!(await isAdmin()) || !meId) return { data: null, error: adminOnly() };

  const problems = templateErrors(draft);
  if (problems.length) return { data: null, error: fail(problems[0]) };

  const row = {
    name: draft.name.trim(),
    heading: draft.heading.trim(),
    subheading: draft.subheading.trim(),
    message: draft.message,
    variables: toJson(
      draft.variables.map((v) => ({
        ...v,
        key: v.key.trim().toLowerCase(),
        label: v.label.trim(),
        options: v.type === "dropdown" ? cleanOptions(v.options) : [],
      })),
    ),
    fields: toJson(draft.fields.map((f) => ({ id: f.id, label: f.label.trim(), required: f.required }))),
    statements: toJson(draft.statements.map((s) => ({ ...s, text: s.text.trim() }))),
    signature_note: draft.signatureNote,
  };

  const saved = draft.id
    ? await supabaseClient.from("form_templates").update(row).eq("id", draft.id).select().maybeSingle()
    : await supabaseClient
        .from("form_templates")
        .insert({ ...row, created_by: meId })
        .select()
        .single();
  if (saved.error) return { data: null, error: dbError(saved.error) };
  if (!saved.data) return { data: null, error: fail("Form not found", 404) };
  changed("forms");
  return { data: toTemplate(saved.data), error: null };
}

/** Admin only: deletes a template. Forms already sent from it keep their own copy. */
async function deleteForm(id: string): Promise<Result<null>> {
  if (!(await isAdmin())) return { data: null, error: adminOnly() };
  const { data, error } = await supabaseClient.from("form_templates").delete().eq("id", id).select("id");
  if (error) return { data: null, error: dbError(error) };
  if (!data?.length) return { data: null, error: fail("Form not found", 404) };
  changed("forms");
  return { data: null, error: null };
}

/** Admin only: who a form can be sent to (everyone but admins), sorted by name */
async function listRecipients(): Promise<Result<FormRecipient[]>> {
  if (!(await isAdmin())) return { data: [], error: adminOnly() };
  const people = await loadPeople();
  return {
    data: [...people.values()]
      .filter((p) => p.role !== null && p.role !== "admin")
      .map((p) => ({ id: p.id, name: p.name, email: p.email, titleId: p.titleId }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    error: null,
  };
}

/** Admin only: every sent form with where it's at, newest first */
async function listAssignments(): Promise<Result<AssignmentRow[]>> {
  if (!(await isAdmin())) return { data: [], error: adminOnly() };
  const { data, error } = await supabaseClient.from("form_assignments").select("*");
  if (error) return { data: [], error: dbError(error) };
  return { data: await withStatus(data ?? []), error: null };
}

/** The signed-in user's sent forms with where each is at, newest first */
async function listMyForms(): Promise<Result<AssignmentRow[]>> {
  const meId = await myId();
  if (!meId) return { data: [], error: NOT_SIGNED_IN };
  const { data, error } = await supabaseClient.from("form_assignments").select("*").eq("user_id", meId);
  if (error) return { data: [], error: dbError(error) };
  return { data: await withStatus(data ?? []), error: null };
}

/**
 * Admin only: sends a template to each of `userIds` with the admin's variable values.
 * The server gives each user their own copy, a notice, and a priority task linking to it.
 */
async function assignForm(formId: string, userIds: string[], values: FormVariableValues): Promise<Result<FormAssignment[]>> {
  const { data, error } = await supabaseClient.rpc("assign_form", {
    p_template: formId,
    p_user_ids: [...new Set(userIds)],
    p_values: toJson(values),
  });
  if (error) return { data: [], error: dbError(error) };
  changed("formAssignments", "priorityTasks");
  const people = await loadPeople();
  return { data: (data ?? []).map((a) => toAssignment(a, people)), error: null };
}

/** A form to show: a sent form, or (for admins) a template preview */
export interface FormForMe {
  form: FormTemplate;
  /** Filled in for {{key}} placeholders */
  values: FormVariableValues;
  /** The sent form, or null for a template preview */
  assignmentId: string | null;
  /** Who the form was sent to; null for a template preview */
  recipient: { name: string; email: string } | null;
  /** Admins see forms read-only */
  preview: boolean;
  submission: AwardFormRequest | null;
}

/** Opens a sent form: for the user it was sent to, or as a read-only preview for admins */
async function getForm(assignmentId: string): Promise<Result<FormForMe | null>> {
  const meId = await myId();
  if (!meId) return { data: null, error: NOT_SIGNED_IN };
  if (!/^[0-9a-f-]{36}$/i.test(assignmentId)) return { data: null, error: fail("This form doesn't exist", 404) };

  const { data: sent, error } = await supabaseClient.from("form_assignments").select("*").eq("id", assignmentId).maybeSingle();
  if (error) return { data: null, error: dbError(error) };
  if (!sent) return { data: null, error: fail("This form doesn't exist", 404) };

  const people = await loadPeople();
  const preview = people.get(meId)?.role === "admin";
  if (!preview && sent.user_id !== meId) return { data: null, error: fail("This form wasn't sent to you", 403) };

  const assignment = toAssignment(sent, people);
  const latest = (await submissionsFor([sent.id])).find((r) => r.user_id === sent.user_id);
  const submission = latest ? toRequest(latest, people) : null;

  return {
    data: {
      form: assignment.template,
      values: assignment.values,
      assignmentId: sent.id,
      recipient: { name: assignment.userName, email: assignment.userEmail },
      preview,
      submission: submission?.type === "form" ? submission : null,
    },
    error: null,
  };
}

/** Admin only: a template as awardees will see it, each variable shown as [Its label] */
async function previewForm(formId: string): Promise<Result<FormForMe | null>> {
  if (!(await isAdmin())) return { data: null, error: adminOnly() };
  const { data, error } = await supabaseClient.from("form_templates").select("*").eq("id", formId).maybeSingle();
  if (error) return { data: null, error: dbError(error) };
  if (!data) return { data: null, error: fail("This form doesn't exist", 404) };
  const form = toTemplate(data);
  return { data: { form, values: previewValues(form), assignmentId: null, recipient: null, preview: true, submission: null }, error: null };
}

/**
 * Sends a filled-in form for admin review. The server checks the answers and builds the
 * signed wording itself from the sent copy, so the browser can't change what was agreed to.
 */
async function submitForm(assignmentId: string, answers: FormAnswers): Promise<Result<AwardFormRequest | null>> {
  const { data, error } = await supabaseClient.rpc("submit_form", {
    p_assignment: assignmentId,
    p_values: toJson(answers.values),
    p_accepted: toJson(answers.accepted),
    p_signature: answers.signature,
  });
  if (error || !data) return { data: null, error: dbError(error) ?? fail("Could not send the form") };
  changed("requests", "formAssignments");
  const request = toRequest(data, await loadPeople());
  return { data: request.type === "form" ? request : null, error: null };
}

export const formsApi = {
  listForms,
  saveForm,
  deleteForm,
  listRecipients,
  listAssignments,
  listMyForms,
  assignForm,
  getForm,
  previewForm,
  submitForm,
};
