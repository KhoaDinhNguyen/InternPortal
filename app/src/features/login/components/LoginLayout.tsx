import BrandMark from "@components/BrandMark";
import Icon, { type IconName } from "@icons/Icon";

const HIGHLIGHTS: { icon: IconName; text: string }[] = [
  { icon: "hours", text: "Log your hours and keep track of your requirements" },
  { icon: "schedule", text: "Plan meetings around your team's availability" },
  { icon: "messages", text: "Message your team and get tech help fast" },
];

/**
 * Sign-in page frame. Wide screens: a blue welcome panel on the left (logo at the top,
 * headline in the middle) and the form on the right. Smaller screens: just the logo and the form.
 */
export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen bg-slate-50">
      <section
        aria-label="About Lalaforever Portal"
        className="relative hidden w-[46%] max-w-160 flex-col justify-center overflow-hidden bg-primary p-12 text-white lg:flex">
        {/* Soft circles for depth */}
        <div aria-hidden="true" className="absolute -top-24 -right-24 size-80 rounded-full bg-white/8" />
        <div aria-hidden="true" className="absolute -bottom-32 -left-20 size-96 rounded-full bg-white/6" />

        {/* Logo in the top corner; the headline and highlights sit in the middle of the panel */}
        <div className="absolute top-12 left-12 flex items-center gap-3">
          <BrandMark inverse />
          <span className="text-lg font-bold">Lalaforever Portal</span>
        </div>

        <div className="relative">
          <h2 className="text-4xl leading-tight font-bold">Your internship, in one place.</h2>
          <ul className="mt-8 flex flex-col gap-4">
            {HIGHLIGHTS.map((h) => (
              <li key={h.text} className="flex items-center gap-3 text-base text-white/90">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white/12">
                  <Icon name={h.icon} size={18} />
                </span>
                {h.text}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <main className="flex flex-1 items-center justify-center p-6">
        <div className="w-full max-w-100">
          <div className="mb-8 flex flex-col items-center text-center lg:items-start lg:text-left">
            <div className="mb-4 lg:hidden">
              <BrandMark size="lg" />
            </div>
            <h1 className="text-2xl font-bold">Welcome back</h1>
            <p className="mt-1 text-sm text-muted">Sign in to Lalaforever Portal</p>
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
