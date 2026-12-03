import React from "react";
import { NavLink } from "react-router-dom";
import { useIsMobile } from "@/hooks/use-mobile";
import { useTenant } from "@/contexts/TenantContext";
import { clientNavigationItems } from "./clientNavigation";
import { MapPin, Phone, Utensils } from "lucide-react";

const expressIcons = { "shopping-cart": Utensils, "map-pin": MapPin, mail: Phone };

const DesktopNavbar = () => {
  const { isTenant, restaurant, getTenantLink, clientTheme } = useTenant();
  const isMobile = useIsMobile();

  if (isMobile) return null;

  const brandName = isTenant && restaurant?.name ? restaurant.name : "DigiMenu";
  const isExpress = clientTheme === "express-red";

  return (
    <nav
      className={isExpress
        ? "client-theme-navbar sticky top-0 z-50 mx-3 mt-3 rounded-full bg-[var(--client-theme-soft-surface)] text-[var(--client-heading)] lg:mx-6"
        : "sticky top-0 z-50 border-b border-white/10 bg-[var(--client-heading)] text-[var(--client-on-heading)]"}
      aria-label="Navigation principale"
    >
      <div className="container-custom px-4">
        <div className="flex h-16 items-center justify-between gap-6">
          <NavLink
            to={getTenantLink("/commander")}
            className={`font-heading flex min-w-0 items-center gap-2.5 text-xl font-semibold tracking-tight transition-colors duration-150 md:text-2xl ${isExpress ? "text-[var(--client-heading)] hover:text-[var(--theme-primary)]" : "text-[var(--client-on-heading)] hover:text-[var(--client-accent)]"}`}
            aria-label={`Commander chez ${brandName}`}
          >
            {isTenant && restaurant?.logo_url ? (
              <img src={restaurant.logo_url} alt={brandName} className={`h-8 w-8 rounded-full border object-cover ${isExpress ? "border-[var(--client-border)]" : "border-white/20"}`} />
            ) : null}
            <span className="truncate">{brandName}</span>
          </NavLink>

          <div className="flex h-full items-center gap-1">
            {clientNavigationItems.map((item) => (
              <NavLink
                key={item.path}
                to={getTenantLink(item.path)}
                className={({ isActive }) => isExpress
                  ? `rounded-[var(--client-button-radius)] px-3 py-2 text-sm font-medium transition-colors duration-150 ${isActive
                    ? "bg-[var(--theme-primary)] text-[var(--theme-on-primary)]"
                    : "text-[var(--client-text)] hover:bg-[var(--client-soft-surface)] hover:text-[var(--client-heading)]"
                  }`
                  : `flex h-full items-center border-b-2 px-3 text-sm font-medium transition-colors duration-150 ${isActive
                    ? "border-[var(--client-accent)] text-[var(--client-on-heading)]"
                    : "border-transparent text-[var(--client-on-heading)] opacity-80 hover:border-white/25 hover:text-[var(--client-on-heading)] hover:opacity-100"
                  }`
                }
              >
                {isExpress && React.createElement(expressIcons[item.icon], { size: 15, className: "mr-2 inline-block", "aria-hidden": true })}
                {item.label}
              </NavLink>
            ))}
          </div>
        </div>
      </div>
    </nav>
  );
};

export default DesktopNavbar;
