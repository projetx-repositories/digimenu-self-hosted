
import "./admin-mobile.css";
import React, { useCallback, useEffect } from 'react';
import { SidebarTrigger, useSidebar } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { SupabaseStatusIndicator } from '@/components/admin/SupabaseStatusIndicator';
import AdminNotificationSystem from '@/components/admin/AdminNotificationSystem';
import { useIsTablet } from '@/hooks/use-tablet';
import { AdminRealtimeProvider } from '@/contexts/AdminRealtimeContext';
import { useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import RestaurantOnboardingTour from '@/components/admin/RestaurantOnboardingTour';

interface NewAdminLayoutProps {
  children: React.ReactNode;
}

const NewAdminLayout: React.FC<NewAdminLayoutProps> = React.memo(({ children }) => {
  const isTablet = useIsTablet();
  const location = useLocation();
  const { setOpenMobile } = useSidebar();
  const { restaurant } = useAuth();

  const restoreAdminScroll = useCallback(() => {
    if (typeof document === "undefined") {
      return;
    }

    const hasOpenDialog = document.querySelector('[role="dialog"][data-state="open"]');
    if (hasOpenDialog) {
      return;
    }

    document.body.style.removeProperty("overflow");
    document.body.style.removeProperty("pointer-events");
    document.body.style.removeProperty("padding-right");
    document.documentElement.style.removeProperty("overflow");
    document.documentElement.style.removeProperty("pointer-events");
  }, []);

  useEffect(() => {
    setOpenMobile(false);

    const animationFrameId = window.requestAnimationFrame(restoreAdminScroll);
    const timeoutId = window.setTimeout(restoreAdminScroll, 250);

    return () => {
      window.cancelAnimationFrame(animationFrameId);
      window.clearTimeout(timeoutId);
    };
  }, [location.pathname, restoreAdminScroll, setOpenMobile]);

  useEffect(() => () => {
    restoreAdminScroll();
  }, [restoreAdminScroll]);

  return (
    <AdminRealtimeProvider>
      <div className="admin-theme-root flex min-h-svh w-full bg-[#F7F7F5]">
        <AppSidebar />
        <main className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="sticky top-0 z-10 flex h-14 shrink-0 items-center justify-between border-b border-[#E8E6E0] bg-[#FCFCFA] px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <SidebarTrigger className={`h-11 w-11 sm:h-8 sm:w-8 text-slate-600 hover:bg-[#F1F0EC] hover:text-slate-950 ${isTablet ? 'shrink-0' : ''}`} />
            <div className="min-w-0">
              <span className="block max-w-[220px] truncate text-sm font-medium text-slate-900">
                {restaurant?.name || "Administration"}
              </span>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <RestaurantOnboardingTour />
            <AdminNotificationSystem />
          </div>
        </div>
        
        {/* Zone de contenu scrollable */}
        <div className={`min-h-0 flex-1 overflow-y-auto ${isTablet ? 'p-4' : 'p-4 sm:p-6 lg:p-8'}`}>
          <div className="mx-auto w-full max-w-[1600px]">
            <SupabaseStatusIndicator />
            {children}
          </div>
        </div>
        </main>
      </div>
    </AdminRealtimeProvider>
  );
});

NewAdminLayout.displayName = "NewAdminLayout";

export default NewAdminLayout;
