import { useEffect, useState } from "react";
import { formsApi, type FormDraft, type FormForMe } from "../../lib/formsApi";
import { subscribe } from "../../lib/live";
import { downloadFormPdf, formPdfContent } from "./pdf";
import type { AssignmentRow, FormAnswers, FormRecipient, FormTemplate, FormVariableValues } from "./types";

/** Admin: every award form template, saving one (resolves to the saved form or an error message) and deleting one */
export function useForms() {
  const [forms, setForms] = useState<FormTemplate[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = () =>
      formsApi.listForms().then(({ data }) => {
        setForms(data);
        setLoading(false);
      });
    load();
    return subscribe("forms", load);
  }, []);

  async function save(draft: FormDraft): Promise<FormTemplate | string> {
    const { data, error } = await formsApi.saveForm(draft);
    return error || !data ? (error?.message ?? "Could not save the form") : data;
  }

  /** Resolves to an error message, or null once deleted; forms already sent are kept */
  async function remove(id: string): Promise<string | null> {
    const { error } = await formsApi.deleteForm(id);
    return error?.message ?? null;
  }

  return { forms, loading, save, remove };
}

/** Admin: forms already sent (with their status), who they can go to, and sending one */
export function useFormAssignments() {
  const [assignments, setAssignments] = useState<AssignmentRow[]>([]);
  const [recipients, setRecipients] = useState<FormRecipient[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = () =>
      formsApi.listAssignments().then(({ data }) => {
        setAssignments(data);
        setLoading(false);
      });
    load();
    formsApi.listRecipients().then(({ data }) => setRecipients(data));
    const offSent = subscribe("formAssignments", load);
    // Submissions and reviews change each sent form's status
    const offRequests = subscribe("requests", load);
    return () => {
      offSent();
      offRequests();
    };
  }, []);

  /** Resolves to an error message, or null once sent */
  async function assign(formId: string, userIds: string[], values: FormVariableValues): Promise<string | null> {
    const { error } = await formsApi.assignForm(formId, userIds, values);
    return error?.message ?? null;
  }

  return { assignments, recipients, loading, assign };
}

type FormState = { data: FormForMe | null; error: string; loading: boolean };
const LOADING: FormState = { data: null, error: "", loading: true };

/** One sent form for the signed-in user, with their latest submission; refreshes when it's reviewed */
export function useFormForMe(assignmentId: string) {
  const [state, setState] = useState<FormState>(LOADING);

  useEffect(() => {
    const load = () =>
      formsApi.getForm(assignmentId).then(({ data, error }) => setState({ data, error: error?.message ?? "", loading: false }));
    load();
    const offSent = subscribe("formAssignments", load);
    const offRequests = subscribe("requests", load);
    return () => {
      offSent();
      offRequests();
    };
  }, [assignmentId]);

  /** Resolves to an error message, or null once sent */
  async function submit(answers: FormAnswers): Promise<string | null> {
    const { data, error } = await formsApi.submitForm(assignmentId, answers);
    return error || !data ? (error?.message ?? "Could not send the form") : null;
  }

  return { ...state, submit };
}

/** Admin: a template as awardees will see it; refreshes when templates change */
export function useFormPreview(formId: string) {
  const [state, setState] = useState<FormState>(LOADING);

  useEffect(() => {
    const load = () =>
      formsApi.previewForm(formId).then(({ data, error }) => setState({ data, error: error?.message ?? "", loading: false }));
    load();
    return subscribe("forms", load);
  }, [formId]);

  return state;
}

/** The signed-in user's sent forms (to complete and completed); refreshes on new forms and reviews */
export function useMyForms() {
  const [forms, setForms] = useState<AssignmentRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = () =>
      formsApi.listMyForms().then(({ data }) => {
        setForms(data);
        setLoading(false);
      });
    load();
    const offSent = subscribe("formAssignments", load);
    const offRequests = subscribe("requests", load);
    return () => {
      offSent();
      offRequests();
    };
  }, []);

  return { forms, loading };
}

/**
 * "Download PDF" on a sent form: loads the form (with its latest submission, if any) and saves
 * it as a PDF. `busyId` is the form being prepared; resolves to an error message, or null.
 */
export function useFormPdf() {
  const [busyId, setBusyId] = useState<string | null>(null);

  async function download(assignmentId: string): Promise<string | null> {
    setBusyId(assignmentId);
    try {
      const { data, error } = await formsApi.getForm(assignmentId);
      if (error || !data) return error?.message || "Couldn't load this form";
      await downloadFormPdf(formPdfContent(data));
      return null;
    } catch {
      return "Couldn't create the PDF. Please try again.";
    } finally {
      setBusyId(null);
    }
  }

  return { busyId, download };
}
