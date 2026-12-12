import PageHeader from "@components/PageHeader";
import { narrowPageClass } from "@styles/ui";
import MyFormsList from "../features/forms/components/MyFormsList";
import { useMyForms } from "../features/forms/hooks";
import { needsCompleting } from "../features/forms/utils";

/** Forms page for interns and NorthStar: award forms sent to them, to complete and completed */
export default function MyFormsPage() {
  const { forms, loading } = useMyForms();

  return (
    <div className={narrowPageClass}>
      <PageHeader title="Forms" description="Award forms sent to you. Complete and sign each one; an admin reviews it once you send it." />
      <MyFormsList heading="To complete" forms={forms.filter((f) => needsCompleting(f.status))} loading={loading} emptyText="Nothing to complete" />
      <MyFormsList heading="Completed" forms={forms.filter((f) => !needsCompleting(f.status))} loading={loading} emptyText="No completed forms yet" />
    </div>
  );
}
