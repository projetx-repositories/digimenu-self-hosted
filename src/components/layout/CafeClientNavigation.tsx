import { Mail, MapPin, ShoppingBag } from "lucide-react";
import { NavLink } from "react-router-dom";
import { useTenant } from "@/contexts/TenantContext";
import { clientNavigationItems } from "@/components/layout/clientNavigation";

interface CafeClientNavigationProps {
  mobile?: boolean;
}

const iconByName = {
  "shopping-cart": ShoppingBag,
  "map-pin": MapPin,
  mail: Mail,
};

const RestaurantIdentity = () => {
  const { restaurant, getTenantLink } = useTenant();
  const name = restaurant?.name || "Restaurant";

  return (
    <NavLink to={getTenantLink("/commander")} className="flex min-w-0 items-center gap-3">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[var(--client-soft-surface)] font-semibold text-[var(--client-heading)]">
        {restaurant?.logo_url ? (
          <img src={restaurant.logo_url} alt={`Logo ${name}`} className="h-full w-full object-cover" />
        ) : (
          name.slice(0, 1).toUpperCase()
        )}
      </span>
      <span className="truncate text-base font-semibold text-[var(--client-heading)]">{name}</span>
    </NavLink>
  );
};

const CafeClientNavigation = ({ mobile = false }: CafeClientNavigationProps) => {
  const { getTenantLink } = useTenant();

  if (mobile) {
    return (
      <>
        <header className="flex items-center justify-between border-b border-[var(--client-border)] bg-[var(--client-surface)] px-4 py-3 lg:hidden">
          <RestaurantIdentity />
        </header>
        <nav
          aria-label="Navigation mobile Comptoir pêche"
          className="fixed inset-x-3 bottom-3 z-40 grid grid-cols-3 rounded-2xl border border-[var(--client-border)] bg-[var(--client-surface)] p-1.5 shadow-[0_12px_30px_rgb(38_36_33_/_0.14)] lg:hidden"
        >
          {clientNavigationItems.map((item) => {
            const Icon = iconByName[item.icon];
            const label = item.path === "/commander" ? "Commande" : item.label;
            return (
              <NavLink
                key={item.path}
                to={getTenantLink(item.path)}
                className={({ isActive }) => `flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-[11px] font-medium transition-colors ${isActive ? "bg-[var(--client-accent)] text-[var(--client-on-accent)]" : "text-[var(--client-muted)]"}`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {label}
              </NavLink>
            );
          })}
        </nav>
      </>
    );
  }

  return (
    <aside className="hidden w-[200px] shrink-0 border-r border-[var(--client-border)] bg-[var(--client-surface)] px-5 py-7 lg:flex lg:flex-col">
      <RestaurantIdentity />
      <nav aria-label="Navigation Comptoir pêche" className="mt-14 space-y-2">
        {clientNavigationItems.map((item) => {
          const Icon = iconByName[item.icon];
          const label = item.path === "/commander" ? "Commande" : item.label;
          return (
            <NavLink
              key={item.path}
              to={getTenantLink(item.path)}
              className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-colors ${isActive ? "bg-[var(--client-soft-surface)] text-[var(--client-accent)]" : "text-[var(--client-text)] hover:bg-[var(--client-soft-surface)]"}`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {label}
            </NavLink>
          );
        })}
      </nav>
    </aside>
  );
};

export default CafeClientNavigation;
