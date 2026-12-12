import { useParams } from "react-router";
import SkeletonRows from "@components/Skeleton";
import { narrowPageClass } from "@styles/ui";
import AwardFormView from "../features/forms/components/AwardFormView";
import { useFormForMe } from "../features/forms/hooks";
import { useAuth } from "../features/login/useAuth";

/** An award form sent to the signed-in user (linked from a priority task); admins see a read-only preview */
export default function FormFillPage() {
  const { assignmentId = "" } = useParams();
  const { user } = useAuth();
  const { data, error, loading, submit } = useFormForMe(assignmentId);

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
          key={`${data.assignmentId}-${data.submission?.id ?? "new"}`}
          data={data}
          name={data.recipient?.name || user?.profile?.name || user?.email || ""}
          onSubmit={submit}
        />
      )}
    </div>
  );
}
