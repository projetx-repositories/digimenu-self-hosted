import type { ReactNode } from "react";

interface ExpressOrderLayoutProps {
  menu: ReactNode;
  order: ReactNode;
  showDesktopOrder: boolean;
}

const ExpressOrderLayout = ({ menu, order, showDesktopOrder }: ExpressOrderLayoutProps) => (
  <section data-testid="express-order-layout" className={`mx-auto grid max-w-[1440px] gap-3 lg:items-start ${showDesktopOrder ? "lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_340px]" : ""}`}>
    <div data-testid="express-menu-panel" className="min-w-0">
      {menu}
    </div>
    {showDesktopOrder && (
      <aside data-testid="express-order-panel" className="hidden lg:sticky lg:top-20 lg:block">
        {order}
      </aside>
    )}
  </section>
);

export default ExpressOrderLayout;
