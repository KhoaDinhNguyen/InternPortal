import PageHeader from "@components/PageHeader";
import { narrowPageClass } from "@styles/ui";
import AssignFormCard from "../features/forms/components/AssignFormCard";
import SentFormsList from "../features/forms/components/SentFormsList";
import { useFormAssignments, useForms } from "../features/forms/hooks";
import { useTitles } from "../features/titles/hooks";

/**
 * Admin-only Assign Forms page: send an award form template to one or more users with its
 * variables filled in, and follow every form already sent.
 */
export default function FormsAssignPage() {
  const { forms } = useForms();
  const { assignments, recipients, loading, assign } = useFormAssignments();
  const { titles } = useTitles();

  return (
    <div className={narrowPageClass}>
      <PageHeader
        title="Assign Forms"
        description="Send an award form to one or more users. You fill in the variables, such as the award name and amount; each user fills in their own fields and gets a priority task to complete it."
      />
      <AssignFormCard forms={forms} recipients={recipients} titles={titles} onAssign={assign} />
      <SentFormsList assignments={assignments} loading={loading} />
    </div>
  );
}
