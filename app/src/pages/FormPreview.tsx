import { useParams } from "react-router";
import SkeletonRows from "@components/Skeleton";
import { narrowPageClass } from "@styles/ui";
import AwardFormView from "../features/forms/components/AwardFormView";
import { useFormPreview } from "../features/forms/hooks";
import { useAuth } from "../features/login/useAuth";

/** Admin-only: an award form template as awardees will see it (read-only) */
export default function FormPreviewPage() {
  const { formId = "" } = useParams();
  const { user } = useAuth();
  const { data, error, loading } = useFormPreview(formId);

  return (
    <div className={narrowPageClass}>
      {loading ? (
        <SkeletonRows rows={4} label="Loading form" className="rounded-card border bg-surface" />
      ) : !data ? (
        <p role="alert" className="py-12 text-center text-sm text-danger">
          {error || "This form couldn't be opened."}
        </p>
      ) : (
        <AwardFormView
          key={`${data.form.id}-${data.form.updatedAt}`}
          data={data}
          name={user?.profile?.name || user?.email || ""}
          // Previews can't be submitted; the button is disabled
          onSubmit={async () => null}
        />
      )}
    </div>
  );
}
