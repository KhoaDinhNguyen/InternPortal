import { useState } from "react";
import { useToast } from "@components/toast/toastContext";
import { cn } from "@lib/cn";
import { primaryButtonClass } from "@styles/ui";
import type { QuickLinkStore } from "../types";
import QuickLinkItem from "./QuickLinkItem";
import QuickLinksModal from "./QuickLinksModal";

interface QuickLinksNavProps {
  linkStore: QuickLinkStore;
}

/**
 * Renders the quick links nav bar that sits above the dashboard grid:
 * - One shortcut per link, in the user's order
 * - "Update quick links" at the end opens a dialog to add, remove and reorder them
 */
export default function QuickLinksNav({ linkStore }: QuickLinksNavProps) {
  const { links, replaceLinks } = linkStore;
  const [editing, setEditing] = useState(false);
  const toast = useToast();

  return (
    <div className="flex flex-wrap items-center gap-3">
      {links.map((link) => (
        <QuickLinkItem key={link.id} link={link} />
      ))}

      <button type="button" onClick={() => setEditing(true)} className={cn(primaryButtonClass, "py-1.5")}>
        Update quick links
      </button>

      {editing && (
        <QuickLinksModal
          links={links}
          onClose={() => setEditing(false)}
          onConfirm={(next) => {
            replaceLinks(next);
            setEditing(false);
            toast("Quick links updated");
          }}
        />
      )}
    </div>
  );
}
