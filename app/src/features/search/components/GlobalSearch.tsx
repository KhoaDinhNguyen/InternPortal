import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import Icon from "@icons/Icon";
import { cn } from "@lib/cn";
import type { Doc } from "../../quickDocs/types";
import type { Ticket } from "../../tickets/types";
import { usePeopleDirectory } from "../hooks";
import type { SearchItem, SearchPage } from "../types";
import { docItems, pageItems, personItems, searchItems, ticketItems } from "../utils";

interface GlobalSearchProps {
  /** Pages the user can open (the sidebar's list) */
  pages: SearchPage[];
  tickets: Ticket[];
  docs: Doc[];
  isAdmin: boolean;
  /** Opens a direct message with someone whose profile you can't view */
  onMessage: (person: { id: string; displayName: string }) => void;
}

const LIST_ID = "global-search-results";
const optionId = (item: SearchItem) => `search-option-${item.id}`;

/**
 * Top-bar search for pages, people, tickets and documents. Press "/" or Ctrl+K to
 * jump to it; ↑ ↓ pick a result, Enter opens it, Escape clears and closes.
 */
export default function GlobalSearch({ pages, tickets, docs, isAdmin, onMessage }: GlobalSearchProps) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const directory = usePeopleDirectory();

  const items = [...pageItems(pages), ...personItems(directory.people, isAdmin), ...ticketItems(tickets), ...docItems(docs)];
  const groups = searchItems(items, query);
  const flat = groups.flatMap((g) => g.items);
  const current = flat[Math.min(active, flat.length - 1)];

  // "/" or Ctrl+K (⌘K) from anywhere except while typing in another field
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const typing = e.target instanceof HTMLElement && (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName));
      if ((e.key === "k" && (e.ctrlKey || e.metaKey)) || (e.key === "/" && !typing)) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  function close() {
    setQuery("");
    setActive(0);
    inputRef.current?.blur();
  }

  function choose(item: SearchItem) {
    close();
    const { action } = item;
    if (action.kind === "go") navigate(action.to);
    else if (action.kind === "open") window.open(action.url, "_blank", "noopener,noreferrer");
    else {
      onMessage({ id: action.userId, displayName: action.name });
      navigate("/messages");
    }
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (flat.length === 0) return;
      const index = flat.indexOf(current);
      setActive((index + (e.key === "ArrowDown" ? 1 : flat.length - 1)) % flat.length);
    } else if (e.key === "Enter" && current) {
      e.preventDefault();
      choose(current);
    } else if (e.key === "Escape") {
      close();
    }
  }

  const showPanel = open && query.trim() !== "";

  return (
    <div className="relative">
      <div className="relative">
        <Icon name="search" size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
        <input
          ref={inputRef}
          type="search"
          role="combobox"
          aria-label="Search people, tickets, documents and pages"
          aria-expanded={showPanel}
          aria-controls={LIST_ID}
          aria-autocomplete="list"
          aria-activedescendant={showPanel && current ? optionId(current) : undefined}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onFocus={() => {
            setOpen(true);
            directory.load();
          }}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
          placeholder="Search…"
          className="h-9 w-36 rounded-lg border bg-slate-50 pr-3 pl-9 text-sm outline-none transition-[width,background-color] placeholder:text-subtle focus:w-56 focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/15 sm:w-56 lg:w-72 lg:focus:w-80"
        />
        <kbd className="pointer-events-none absolute top-1/2 right-2.5 hidden -translate-y-1/2 rounded border bg-surface px-1.5 text-2xs text-muted lg:block">/</kbd>
      </div>

      {showPanel && (
        // mousedown would blur the input before the click lands, so keep focus in it
        <div
          onMouseDown={(e) => e.preventDefault()}
          className="absolute top-full right-0 z-50 mt-2 w-[min(26rem,calc(100vw-2rem))] overflow-hidden rounded-card border bg-surface shadow-xl">
          <div id={LIST_ID} role="listbox" aria-label="Search results" className="max-h-[min(28rem,70vh)] overflow-y-auto py-1.5">
            {groups.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-muted">
                {directory.loaded ? `No matches for “${query.trim()}”` : "Searching…"}
              </p>
            ) : (
              groups.map((g) => (
                <div key={g.group} role="group" aria-labelledby={`search-group-${g.group}`}>
                  <div id={`search-group-${g.group}`} className="px-4 pt-2 pb-1 text-xs font-semibold text-muted">
                    {g.group}
                  </div>
                  {g.items.map((item) => {
                    const selected = item === current;
                    return (
                      <div
                        key={item.id}
                        id={optionId(item)}
                        role="option"
                        aria-selected={selected}
                        onClick={() => choose(item)}
                        onMouseEnter={() => setActive(flat.indexOf(item))}
                        className={cn("flex cursor-pointer items-center gap-3 px-4 py-2", selected && "bg-primary-light")}>
                        <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-md", selected ? "bg-surface text-primary" : "bg-slate-100 text-muted")}>
                          <Icon name={item.icon} size={16} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold">{item.title}</span>
                          <span className="block truncate text-xs text-muted">{item.detail}</span>
                        </span>
                      </div>
                    );
                  })}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
