import { useState } from "react";
import Card from "@components/Card";
import CardHeader from "@components/CardHeader";
import EmptyState from "@components/EmptyState";
import { useToast } from "@components/toast/toastContext";
import { cn } from "@lib/cn";
import { primaryButtonClass } from "@styles/ui";
import type { DocStore } from "../types";
import DocEntry from "./DocEntry";
import QuickDocsModal from "./QuickDocsModal";

interface QuickDocsWidgetProps {
  docStore: DocStore;
}

/**
 * Renders the quick docs widget, includes:
 * - "Update" (primary) opens a dialog to add, remove and reorder documents, like quick links
 * - Document list (empty until someone adds one)
 */
export default function QuickDocsWidget({ docStore }: QuickDocsWidgetProps) {
  const { docs, replaceDocs } = docStore;
  const [editing, setEditing] = useState(false);
  const toast = useToast();

  return (
    <Card>
      <CardHeader
        title="Quick Docs"
        action={
          <button
            type="button"
            onClick={() => setEditing(true)}
            aria-label="Update quick docs"
            className={cn(primaryButtonClass, "px-3 py-1 text-caption")}>
            Update
          </button>
        }
      />

      <div className="flex flex-col gap-0.5 px-3 py-2.5">
        {docs.length === 0 ? (
          <EmptyState compact icon="doc" message="No documents yet" hint="Add the ones you use often with Update." />
        ) : (
          docs.map((doc) => <DocEntry key={doc.id} doc={doc} />)
        )}
      </div>

      {editing && (
        <QuickDocsModal
          docs={docs}
          onClose={() => setEditing(false)}
          onConfirm={(next) => {
            replaceDocs(next);
            setEditing(false);
            toast("Quick docs updated");
          }}
        />
      )}
    </Card>
  );
}
