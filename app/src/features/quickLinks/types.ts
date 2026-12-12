export interface QuickLink {
  id: string
  /** Short name shown on the shortcut */
  label: string
  url: string
}

/** What `useQuickLinks` returns; passed to the nav bar as one object */
export interface QuickLinkStore {
  /** The shortcuts, in the order they show */
  links: QuickLink[]
  /** Replaces every shortcut at once (the Update quick links dialog's Confirm) */
  replaceLinks: (links: QuickLink[]) => void
}

/** Errors on the dialog's "add a link" fields */
export type QuickLinkErrors = Partial<Record<"label" | "url", string>>
