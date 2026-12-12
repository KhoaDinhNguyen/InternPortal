import MyFormsList from "../../forms/components/MyFormsList";
import type { AssignmentRow } from "../../forms/types";
import { needsCompleting } from "../../forms/utils";
import SectionHeading from "./SectionHeading";

interface FormsSectionProps {
  forms: AssignmentRow[];
  loading: boolean;
  description: string;
}

/** Forms: the award forms sent to the user, to complete and completed; each opens its details page */
export default function FormsSection({ forms, loading, description }: FormsSectionProps) {
  return (
    <div className="flex flex-col gap-5">
      <SectionHeading title="Forms" description={description} />
      <MyFormsList heading="To complete" forms={forms.filter((f) => needsCompleting(f.status))} loading={loading} emptyText="Nothing to complete" />
      <MyFormsList heading="Completed" forms={forms.filter((f) => !needsCompleting(f.status))} loading={loading} emptyText="No completed forms yet" />
    </div>
  );
}
