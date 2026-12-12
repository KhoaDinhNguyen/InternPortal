export interface Doc {
  id: number
  /** Short name shown in the list */
  title: string
  url: string
  updatedAt: string
  type: string
}

/** What `useDocs` returns; passed to the widget (and search) as one object */
export interface DocStore {
  /** The documents, in the order they show */
  docs: Doc[]
  /** Replaces every document at once (the Update quick docs dialog's Confirm) */
  replaceDocs: (docs: Doc[]) => void
}

/** Errors on the dialog's "add a document" fields */
export type DocErrors = Partial<Record<"label" | "url", string>>
