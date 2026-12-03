import type { TemplateLayoutProps } from "./types";

const QuickServiceTemplate = ({ zones, style }: TemplateLayoutProps) => (
  <main data-testid="restaurant-template-quick-service" style={style} className="min-h-screen bg-[var(--restaurant-background)] text-[var(--restaurant-text)]">
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-5 sm:px-6">
      <section className="rounded-2xl bg-[var(--restaurant-primary)] p-5 text-white">{zones.top}</section>
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{zones.highlights}</section>
      <section>{zones.menu}</section>
      <footer className="border-t pt-5">{zones.footer}</footer>
    </div>
  </main>
);

export default QuickServiceTemplate;
