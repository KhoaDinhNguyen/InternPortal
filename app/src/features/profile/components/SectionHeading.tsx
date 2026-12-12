/** Title and one-line description at the top of a profile section */
export default function SectionHeading({ title, description }: { title: string; description: string }) {
  return (
    <div className="mb-5">
      <h2 className="text-base font-bold">{title}</h2>
      <p className="mt-0.5 text-caption text-muted">{description}</p>
    </div>
  );
}
