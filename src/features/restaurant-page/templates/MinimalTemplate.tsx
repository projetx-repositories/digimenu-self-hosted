import type { TemplateLayoutProps } from "./types";

const MinimalTemplate = ({ zones, style }: TemplateLayoutProps) => (
  <main data-testid="restaurant-template-minimal" style={style} className="min-h-screen bg-[var(--restaurant-background)] text-[var(--restaurant-text)]">
    <div className="mx-auto max-w-4xl space-y-10 px-4 py-10 sm:px-6">
      <section className="border-b pb-6">{zones.intro}</section>
      <section>{zones.menu}</section>
      <footer className="border-t pt-6 text-sm">{zones.footer}</footer>
    </div>
  </main>
);

export default MinimalTemplate;
