/** A question the awardee answers on an award form (their full name, email, …); always a text box */
export interface FormField {
  id: string;
  label: string;
  required: boolean;
}

/** A statement the awardee ticks (instead of initialling); optional ones are the "*" items */
export interface FormStatement {
  id: string;
  text: string;
  required: boolean;
}

/** The only kinds of variable a template can have */
export type FormVariableType = "text" | "dropdown" | "date";

/**
 * A value the admin fills in when sending the form (award name, amount, …), not something
 * the awardee types. Written as {{key}} in the heading, message and statements.
 */
export interface FormVariable {
  id: string;
  /** Placeholder name: {{key}} */
  key: string;
  label: string;
  type: FormVariableType;
  /** Choices for a dropdown; empty for the other types */
  options: string[];
  required: boolean;
}

/** Variable values for one sent form, keyed by variable key */
export type FormVariableValues = Record<string, string>;

/**
 * Admin-editable award form template. Text in `heading`, `subheading`, `message` and
 * statements can use {{name}} (the awardee's name) and {{key}} for each variable.
 */
export interface FormTemplate {
  id: string;
  /** Admin-facing name, e.g. "2026 Still Our Children – Winner" */
  name: string;
  /** Large heading at the top of the form, e.g. "{{award}}" */
  heading: string;
  /** Line under the heading, e.g. "{{amount}}" */
  subheading: string;
  message: string;
  variables: FormVariable[];
  fields: FormField[];
  statements: FormStatement[];
  /** Paragraph shown above the signature */
  signatureNote: string;
  updatedAt: string;
}

/**
 * A form sent to one user. It keeps its own copy of the template as it was when sent,
 * so it still opens after the template is edited or deleted. Sent forms are never deleted.
 */
export interface FormAssignment {
  id: string;
  template: FormTemplate;
  values: FormVariableValues;
  userId: string;
  userName: string;
  userEmail: string;
  assignedAt: string;
  assignedByName: string;
}

/** Someone a form can be sent to (any account but an admin) */
export interface FormRecipient {
  id: string;
  name: string;
  email: string;
  titleId: string | null;
}

/** Where a sent form is: not filled in yet, or the status of its latest submission */
export type AssignmentStatus = "not_submitted" | "pending" | "approved" | "rejected";

/** A sent form with where it's at (admin's Sent forms list, and the user's Forms page) */
export interface AssignmentRow extends FormAssignment {
  status: AssignmentStatus;
  /** When the latest submission was sent, if there is one */
  submittedAt?: string;
}

/** What the awardee entered, keyed by field / statement id */
export interface FormAnswers {
  values: Record<string, string>;
  accepted: Record<string, boolean>;
  /** Typed "Firstname Lastname" */
  signature: string;
}

/** Exact wording the awardee agreed to, saved with the submission so later edits don't change it */
export interface FormSnapshot {
  formId: string;
  /** The sent form this answers; missing on submissions made before forms were sent one by one */
  assignmentId?: string;
  formName: string;
  /** Rendered heading and subheading (placeholders filled in) */
  heading?: string;
  subheading?: string;
  /** Rendered message (placeholders filled in) */
  header: string;
  /** The values the admin chose when sending the form */
  variables?: { label: string; value: string }[];
  fields: { label: string; required: boolean; value: string }[];
  statements: { text: string; required: boolean; accepted: boolean }[];
  signatureNote: string;
  signature: string;
  /** `YYYY-MM-DD` the form was signed */
  signedOn: string;
}
