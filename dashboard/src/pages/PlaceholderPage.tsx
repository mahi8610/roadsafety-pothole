interface PlaceholderPageProps {
  title: string;
  description: string;
}

export function PlaceholderPage({ title, description }: PlaceholderPageProps) {
  return (
    <section className="rounded-card bg-brand-card p-6 shadow-sm">
      <h1 className="text-2xl font-bold text-brand-text">{title}</h1>
      <p className="mt-2 text-sm text-brand-muted">{description}</p>
    </section>
  );
}
