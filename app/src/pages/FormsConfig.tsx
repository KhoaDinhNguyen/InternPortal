import { useState } from "react";
import PageHeader from "@components/PageHeader";
import { useConfirmed } from "@components/toast/toastContext";
import { narrowPageClass } from "@styles/ui";
import FormEditor from "../features/forms/components/FormEditor";
import TemplateList from "../features/forms/components/TemplateList";
import { useForms } from "../features/forms/hooks";

/**
 * Admin-only Forms Config page: award form templates, each with variables (filled in when
 * the form is sent) and fields (filled in by the awardee). Edit one (or create a new one) below
 * the list; Preview opens it as the awardee sees it. Forms are sent from Assign Forms.
 */
export default function FormsConfigPage() {
  const { forms, loading, save, remove } = useForms();
  const confirmed = useConfirmed();
  // null = editor closed, "new" = new template, otherwise the template id
  const [editing, setEditing] = useState<string | null>(null);
  const editingForm = forms.find((f) => f.id === editing);

  async function deleteTemplate(id: string) {
    const failure = await confirmed(remove, "Template deleted")(id);
    if (!failure && editing === id) setEditing(null);
    return failure;
  }

  return (
    <div className={narrowPageClass}>
      <PageHeader
        title="Forms Config"
        description="Award form templates. Variables such as the award name or amount are filled in when you send a form from Assign Forms; fields are filled in by the awardee. Submissions go to Request History for review."
      />

      <TemplateList forms={forms} loading={loading} onNew={() => setEditing("new")} onEdit={setEditing} onDelete={deleteTemplate} />

      {editing && (editing === "new" || editingForm) && (
        <FormEditor
          key={editing}
          form={editingForm}
          // After the first save the draft carries its id, so later saves update the same template
          onSave={save}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
