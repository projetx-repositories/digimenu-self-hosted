
import React from "react";
import Navbar from "./Navbar";
import Footer from "./Footer";
import { useTenant } from "@/contexts/TenantContext";
import ClientThemeFrame from "./ClientThemeFrame";
import ClientPageLoading from "./ClientPageLoading";
import CafeClientNavigation from "./CafeClientNavigation";
import TableSessionHostApprovals from "./TableSessionHostApprovals";

interface LayoutProps {
  children: React.ReactNode;
}

const Layout = ({ children }: LayoutProps) => {
  const { clientTheme, expressTheme, theme, isTenant, isLoading, restaurant } = useTenant();

  // A tenant defaults to Classic until its asynchronous restaurant query resolves.
  // Rendering the client frame before then creates a visible Classic-theme flash.
  if (isTenant && isLoading) {
    return <ClientPageLoading message="Chargement du restaurant..." />;
  }

  const isCafePeach = clientTheme === "cafe-peach";

  return (
    <ClientThemeFrame themeId={clientTheme} expressTheme={expressTheme} theme={theme}>
      <>
        {isCafePeach ? (
          <div className="flex min-h-screen bg-[var(--client-surface)] text-[var(--client-text)] lg:min-h-[calc(100vh-7rem)]">
            <CafeClientNavigation />
            <div className="min-w-0 flex-1 pb-24 lg:pb-0">
              <CafeClientNavigation mobile />
              <main className="min-w-0">{children}</main>
            </div>
          </div>
        ) : (
          <div className="flex min-h-screen flex-col bg-[var(--client-page-bg)] text-[var(--client-text)]">
            <Navbar />
            <main className="flex-grow">{children}</main>
            <Footer />
          </div>
        )}
        {isTenant && restaurant?.id && <TableSessionHostApprovals restaurantId={restaurant.id} />}
      </>
    </ClientThemeFrame>
  );
};

export default Layout;
