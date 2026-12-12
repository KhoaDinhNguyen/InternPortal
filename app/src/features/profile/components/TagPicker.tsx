import { useId, useState } from "react";
import ChevronIcon from "@icons/ChevronIcon";
import CloseIcon from "@icons/CloseIcon";
import { cn } from "@lib/cn";
import { addUnique } from "../utils";
import { FieldLabel } from "./FormFields";

interface TagPickerProps {
  /** Id of the text input, so the label points at it */
  id: string;
  label: string;
  /** Suggestions in the dropdown; anything else typed can still be added */
  options: string[];
  value: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  required?: boolean;
  optional?: boolean;
  error?: string;
}

const MAX_SHOWN = 8;

/**
 * Multi-select with a search box (Skills, Languages): type to filter the dropdown,
 * pick with a click or Enter, or press Enter on new text to add it as is.
 * Chosen items show as chips with a remove button; Backspace in an empty box removes the last one.
 */
export default function TagPicker({ id, label, options, value, onChange, placeholder, required, optional, error }: TagPickerProps) {
  const listId = useId();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const q = query.trim().toLowerCase();
  const taken = new Set(value.map((v) => v.toLowerCase()));
  // Options that start with the typed text come first ("eng" → English before Bengali)
  const matches = options
    .filter((o) => !taken.has(o.toLowerCase()) && o.toLowerCase().includes(q))
    .sort((a, b) => Number(!a.toLowerCase().startsWith(q)) - Number(!b.toLowerCase().startsWith(q)))
    .slice(0, MAX_SHOWN);
  // Offer the typed text itself when it isn't an option or already chosen
  const canAddTyped = !!q && !taken.has(q) && !options.some((o) => o.toLowerCase() === q);
  const items = canAddTyped ? [...matches, query.trim()] : matches;
  const activeIndex = Math.min(active, items.length - 1);

  function pick(item: string) {
    onChange(addUnique(value, item));
    setQuery("");
    setActive(0);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setOpen(true);
      if (items.length) setActive((a) => (Math.min(a, items.length - 1) + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length);
    } else if (e.key === "Enter") {
      // Never submit the profile form from here
      e.preventDefault();
      if (open && items[activeIndex]) pick(items[activeIndex]);
    } else if (e.key === "Escape") {
      setOpen(false);
    } else if (e.key === "Backspace" && !query && value.length) {
      onChange(value.slice(0, -1));
    }
  }

  const showList = open && items.length > 0;
  const optionId = (i: number) => `${listId}-option-${i}`;

  return (
    <div>
      <FieldLabel htmlFor={id} label={label} required={required} optional={optional} />

      <div className="relative">
        <div
          className={cn(
            "flex min-h-10 flex-wrap items-center gap-1.5 rounded-lg border bg-surface px-2 py-1.5 transition-colors focus-within:border-primary",
            error && "border-red-200",
          )}>
          {value.map((tag) => (
            <span key={tag} className="flex items-center gap-1 rounded-md bg-primary-light py-0.5 pr-1 pl-2 text-xs font-semibold text-primary">
              {tag}
              <button
                type="button"
                onClick={() => onChange(value.filter((v) => v !== tag))}
                aria-label={`Remove ${tag}`}
                className="flex size-4 items-center justify-center rounded hover:bg-primary/15">
                <CloseIcon size={8} />
              </button>
            </span>
          ))}

          <input
            id={id}
            role="combobox"
            aria-expanded={showList}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={showList ? optionId(activeIndex) : undefined}
            aria-invalid={!!error}
            autoComplete="off"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => setOpen(false)}
            onKeyDown={onKeyDown}
            placeholder={value.length ? "Add more…" : placeholder}
            className="min-w-30 flex-1 bg-transparent px-1 py-0.5 text-sm outline-none placeholder:text-subtle"
          />

          <button
            type="button"
            tabIndex={-1}
            aria-label={`${open ? "Hide" : "Show"} ${label.toLowerCase()} options`}
            // Keep focus in the input so the list doesn't close on blur
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              setOpen((o) => !o);
              document.getElementById(id)?.focus();
            }}
            className="flex size-6 items-center justify-center rounded text-muted hover:text-primary">
            <ChevronIcon flipped={showList} />
          </button>
        </div>

        {showList && (
          <ul
            id={listId}
            role="listbox"
            aria-label={label}
            className="absolute inset-x-0 top-full z-20 mt-1 max-h-60 overflow-y-auto rounded-card border bg-surface py-1 shadow-lg">
            {items.map((item, i) => {
              const isTyped = canAddTyped && i === items.length - 1;
              return (
                <li
                  key={item}
                  id={optionId(i)}
                  role="option"
                  aria-selected={i === activeIndex}
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => pick(item)}
                  className={cn("cursor-pointer px-3 py-1.5 text-sm", i === activeIndex && "bg-primary-light text-primary")}>
                  {isTyped ? (
                    <>
                      Add “<span className="font-semibold">{item}</span>”
                    </>
                  ) : (
                    item
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {error && <p className="mt-1 text-xs text-danger">{error}</p>}
    </div>
  );
}
