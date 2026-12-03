import type { TemplateLayoutProps } from "./types";

const BistroTemplate = ({ zones, style }: TemplateLayoutProps) => (
  <main data-testid="restaurant-template-bistro" style={style} className="min-h-screen bg-[var(--restaurant-background)] text-[var(--restaurant-text)]">
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-6 sm:px-6">
      <section className="rounded-3xl bg-white p-5 shadow-sm">{zones.hero}</section>
      <section className="grid gap-4 md:grid-cols-3">{zones.context}{zones.discovery}</section>
      <section>{zones.menu}</section>
      <footer className="border-t pt-6">{zones.footer}</footer>
    </div>
  </main>
);

export default BistroTemplate;
