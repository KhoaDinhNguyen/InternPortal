import { DEMO_ACCOUNTS } from "../mockData";
import type { DemoAccount } from "../types";

/** "Try a demo account": a chip per demo role that fills in the form (it doesn't sign in) */
export default function DemoAccounts({ onPick }: { onPick: (account: DemoAccount) => void }) {
  return (
    <div className="mt-6">
      <p className="mb-2 text-center text-xs font-semibold text-muted lg:text-left">Try a demo account</p>
      <div className="flex flex-wrap justify-center gap-2 lg:justify-start">
        {DEMO_ACCOUNTS.map((a) => (
          <button
            key={a.email}
            type="button"
            onClick={() => onPick(a)}
            title={`Fills in ${a.email}`}
            className="rounded-full border bg-surface px-3.5 py-1.5 text-sm font-semibold transition-colors hover:border-primary hover:bg-primary-light hover:text-primary">
            {a.label}
          </button>
        ))}
      </div>
    </div>
  );
}
