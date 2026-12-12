import type { FormAssignment, FormTemplate } from "./types";

/** Seeded award form template, matching the 2026 Still Our Children acceptance document (bank section left out on purpose) */
export const SOC_FORM_ID = "form-soc-2026";

/** Seeded sent form: the template above, sent to Taylor Brooks (linked from their seeded priority task) */
export const SOC_ASSIGNMENT_ID = "assign-soc-2026-taylor";

export const SEED_FORMS: FormTemplate[] = [
  {
    id: SOC_FORM_ID,
    name: "2026 Still Our Children – Award Acceptance",
    heading: "{{award}}",
    subheading: "{{amount}}",
    variables: [
      { id: "v-award", key: "award", label: "Award name", type: "text", options: [], required: true },
      { id: "v-amount", key: "amount", label: "Amount", type: "dropdown", options: ["$500 USD", "$250 USD"], required: true },
    ],
    message:
      "Congratulations {{name}}! We are honored to award you with the {{award}}. Please complete the fields below.\n\nAny statement you do not agree to, please email scholarships@lalaforever.org with the specific statement and we will let you know if/how we can proceed. Statements marked optional are not mandatory to accept the award.",
    fields: [
      { id: "f-name", label: "Full Name of Awardee", required: true },
      { id: "f-address", label: "Mailing Address of Awardee", required: true },
      { id: "f-phone", label: "Best Contact # of Awardee", required: true },
      { id: "f-email", label: "E-mail Address of Awardee", required: true },
    ],
    statements: [
      { id: "s-accept", text: "You accept the {{award}} in the amount of {{amount}}.", required: true },
      {
        id: "s-timing",
        text: "You understand you will receive your award by the 1st of September (via wire or check), contingent upon the verification of the documents submitted with your Scholarship Application.",
        required: true,
      },
      {
        id: "s-one-time",
        text: "You understand that at this time, this is a one-time award, but is under consideration to be increased & renewable for up to 3 (three) additional years, or until your degree is earned (whichever occurs first).",
        required: true,
      },
      {
        id: "s-recertify",
        text: "You understand (if deemed renewable) for renewal you will have to re-certify / confirm your enrollment with all necessary documents (more info on recertification will be provided with the receipt of your award).",
        required: false,
      },
      {
        id: "s-revoke",
        text: "You understand this award can be revoked should you not uphold your academic standing, uphold your school enrollment, exhibit public behavior that directly conflicts with Lalaforever's mission and what we embody, as well as any other reason we deem sufficient.",
        required: true,
      },
      {
        id: "s-picture",
        text: "You agree to have your picture published on the Lalaforever Inc. website, as well as on any publication related to the non-profit (with notification provided prior to the publication).",
        required: false,
      },
      {
        id: "s-full-name",
        text: "You agree to have your full name published on the Lalaforever Inc. website, as well as on any publication related to the non-profit (with notification provided prior to the publication).",
        required: false,
      },
      {
        id: "s-age",
        text: "You agree to have your age published on the Lalaforever Inc. website, as well as on any publication related to the non-profit (with notification provided prior to the publication).",
        required: false,
      },
      {
        id: "s-university",
        text: "You agree to have your University's name published on the Lalaforever Inc. website, as well as on any publication related to the non-profit (with notification provided prior to the publication).",
        required: false,
      },
      {
        id: "s-north-star",
        text: "You agree to be a \"LalaForever North Star\" with the understanding your actions will not only reflect on yourself, but also on Lalaforever Inc. As a North Star, our youth will look at you as an exemplary example of someone who is a leader, who is consistent, who is actively being intentional with their actions, and mindful of their character, to reach their goals and purpose while helping others in the process.",
        required: true,
      },
    ],
    signatureNote:
      "By signing this form you are also providing permission for your university to release your enrollment status and academic transcript to Lalaforever Inc. for review each semester of enrollment. Your signature below indicates that you confirm everything above, and in your original scholarship application, is true, and understand, under the penalty of perjury, that you hereby declare with your signature below that you (the awardee) filled out everything above, and all its contents, are true, correct, and your own.",
    updatedAt: "2026-09-01T09:00:00.000Z",
  },
];

/** Used until an admin sends a form; user ids are the demo accounts in `login/mockData` */
export const SEED_FORM_ASSIGNMENTS: FormAssignment[] = [
  {
    id: SOC_ASSIGNMENT_ID,
    template: SEED_FORMS[0],
    values: { award: "2026 Lalaforever's Still Our Children Scholarship", amount: "$250 USD" },
    userId: "8f1c2a4e-0012",
    userName: "Taylor Brooks",
    userEmail: "taylor@portal.com",
    assignedAt: "2026-09-02T09:00:00.000Z",
    assignedByName: "Admin User",
  },
];

/** What each variable type is called in the template editor */
export const VARIABLE_TYPE_LABELS = {
  text: "Text",
  dropdown: "Dropdown",
  date: "Date",
} as const;

