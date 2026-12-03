import React, { useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Mail, MapPin, Menu, ShoppingCart, X } from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";
import { useTenant } from "@/contexts/TenantContext";
import { clientNavigationItems } from "./clientNavigation";

const MobileNavbar = () => {
  const { isTenant, restaurant, getTenantLink, clientTheme } = useTenant();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isMobile = useIsMobile();

  const closeMobileMenu = () => setMobileMenuOpen(false);

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeMobileMenu();
    };

    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, []);

  if (!isMobile) return null;

  const brandName = isTenant && restaurant?.name ? restaurant.name : "DigiMenu";
  const isExpress = clientTheme === "express-red";
  const navigationIcons = { "shopping-cart": ShoppingCart, "map-pin": MapPin, mail: Mail };
  const navigationItems = clientNavigationItems.map((item) => ({ ...item, to: getTenantLink(item.path), icon: navigationIcons[item.icon] }));

  return (
    <>
      <nav
        className={isExpress
          ? "client-theme-navbar sticky top-0 z-50 border-b border-[var(--client-border)] bg-[var(--client-surface)] text-[var(--client-heading)]"
          : "sticky top-0 z-50 border-b border-white/10 bg-[var(--client-heading)] text-[var(--client-on-heading)]"}
        aria-label="Navigation principale mobile"
      >
        <div className="container-custom px-4">
          <div className="flex h-16 items-center justify-between gap-4">
            <NavLink
              to={getTenantLink("/commander")}
              className={`font-heading flex min-w-0 items-center gap-2 text-lg font-semibold tracking-tight transition-colors duration-150 ${isExpress ? "text-[var(--client-heading)] hover:text-[var(--theme-primary)]" : "text-[var(--client-on-heading)] hover:text-[var(--client-accent)]"}`}
              onClick={closeMobileMenu}
              aria-label={`Commander chez ${brandName}`}
            >
              {isTenant && restaurant?.logo_url ? (
                <img src={restaurant.logo_url} alt={brandName} className={`h-7 w-7 rounded-full border object-cover ${isExpress ? "border-[var(--client-border)]" : "border-white/20"}`} />
              ) : null}
              <span className="truncate">{brandName}</span>
            </NavLink>

            <Button
              variant="ghost"
              size="icon"
              onClick={() => setMobileMenuOpen((open) => !open)}
              className={isExpress
                ? "h-9 w-9 text-[var(--client-heading)] transition-colors hover:bg-[var(--client-soft-surface)]"
                : "h-9 w-9 rounded-[var(--client-button-radius)] text-[var(--client-on-heading)] transition-colors hover:bg-white/10"}
              aria-label={mobileMenuOpen ? "Fermer le menu" : "Ouvrir le menu"}
              aria-expanded={mobileMenuOpen}
              aria-controls="client-mobile-navigation"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
            </Button>
          </div>
        </div>
      </nav>

      {mobileMenuOpen && <button type="button" className="fixed inset-0 z-40 cursor-default bg-black/40" aria-label="Fermer le menu" onClick={closeMobileMenu} />}

      <div
        id="client-mobile-navigation"
        role="dialog"
        aria-modal="true"
        aria-label="Navigation mobile"
        aria-hidden={!mobileMenuOpen}
        className={`fixed right-0 top-16 z-50 h-[calc(100vh-4rem)] w-80 max-w-[calc(100vw-2rem)] border-l border-[var(--client-border)] bg-[var(--client-surface)] text-[var(--client-text)] shadow-[-12px_0_32px_rgb(41_37_32_/_0.12)] transition-transform duration-200 ease-out ${mobileMenuOpen ? "translate-x-0" : "translate-x-full"}`}
      >
        <nav className="p-4" aria-label="Liens de navigation mobile">
          <p className="px-3 pb-2 text-xs font-medium text-[var(--client-text)]/60">Navigation</p>
          <div className="space-y-1">
            {navigationItems.map((item) => {
              const IconComponent = item.icon;
              return (
                <NavLink
                  key={item.to + item.label}
                  to={item.to}
                  onClick={closeMobileMenu}
                  className={({ isActive }) => `flex items-center gap-3 rounded-[var(--client-button-radius)] px-3 py-3 text-sm font-medium transition-colors ${isActive
                    ? "bg-[var(--client-soft-surface)] text-[var(--client-heading)]"
                    : "text-[var(--client-text)] hover:bg-[var(--client-soft-surface)]"
                  }`}
                >
                  <IconComponent className={`h-4 w-4 ${"text-[var(--client-accent)]"}`} aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </div>
        </nav>
      </div>
    </>
  );
};

export default MobileNavbar;
