import { useTenant } from "@/contexts/TenantContext";

/** Minimal footer for client theme pages displaying only the restaurant copyright notice. */
const Footer = () => {
  const { isTenant, restaurant, clientTheme } = useTenant();
  const brandName = isTenant && restaurant?.name ? restaurant.name : "DigiMenu";

  return (
    <footer
      className={`client-theme-footer relative overflow-hidden bg-[var(--client-heading)] py-6 text-[var(--client-on-heading)] ${
        clientTheme === "express-red"
          ? "client-theme-footer--express border-t border-[var(--client-theme-border)]"
          : ""
      }`}
    >
      <div className="container-custom relative z-10 text-center text-xs">
        <p className="opacity-80">
          © {new Date().getFullYear()} {brandName}. Tous droits réservés.
        </p>
      </div>
    </footer>
  );
};

export default Footer;
