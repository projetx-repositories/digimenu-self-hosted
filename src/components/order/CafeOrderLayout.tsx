import type { ReactNode } from "react";

interface CafeOrderLayoutProps {
  menu: ReactNode;
  order: ReactNode;
  showDesktopOrder: boolean;
}

const CafeOrderLayout = ({ menu, order, showDesktopOrder }: CafeOrderLayoutProps) => (
  <section
    data-testid="cafe-order-layout"
    className="grid min-w-0 overflow-x-hidden lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start"
  >
    <div data-testid="cafe-menu-panel" className="min-w-0">
      {menu}
    </div>
    {showDesktopOrder && (
      <aside
        data-testid="cafe-order-panel"
        className="hidden min-w-0 border-l border-[var(--client-border)] bg-[var(--client-surface)] p-5 lg:sticky lg:top-6 lg:block lg:max-h-[calc(100vh-3rem)]"
      >
        {order}
      </aside>
    )}
  </section>
);

export default CafeOrderLayout;
