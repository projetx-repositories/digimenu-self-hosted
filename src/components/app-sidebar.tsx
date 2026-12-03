import * as React from "react";
import {
  ChefHat,
  ExternalLink,
  FolderTree,
  LayoutDashboard,
  Package,
  Palette,
  Settings,
  ShoppingCart,
  Table2,
  UtensilsCrossed,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { NavMain } from "@/components/nav-main";
import { NavUser } from "@/components/nav-user";
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader } from "@/components/ui/sidebar";
import { useAuth } from "@/contexts/AuthContext";
import { queryKeys } from "@/lib/queryKeys";
import * as menuService from "@/services/menuService";
import * as orderService from "@/services/orderService";
import * as tableService from "@/services/tableService";
import * as variantService from "@/services/variantService";

const NAV_ITEMS: {
  title: string;
  url: string;
  icon: typeof LayoutDashboard;
  section: string;
}[] = [
  { title: "Tableau de bord", url: "/admin/dashboard", icon: LayoutDashboard, section: "Opérations" },
  { title: "Commandes", url: "/admin/orders", icon: ShoppingCart, section: "Opérations" },
  { title: "Tables", url: "/admin/tables", icon: Table2, section: "Opérations" },
  { title: "Menu", url: "/admin/menu", icon: UtensilsCrossed, section: "Carte" },
  { title: "Catégories", url: "/admin/categories", icon: FolderTree, section: "Carte" },
  { title: "Variantes", url: "/admin/variants", icon: Package, section: "Carte" },
  { title: "Personnalisation", url: "/admin/personnalisation", icon: Palette, section: "Espace client" },
  { title: "Paramètres", url: "/admin/settings", icon: Settings, section: "Paramètres" },
];

export const AppSidebar = React.memo(({ ...props }: React.ComponentProps<typeof Sidebar>) => {
  const { user, restaurant } = useAuth();
  const queryClient = useQueryClient();
  const userData = React.useMemo(() => ({
    name: restaurant?.name || "Admin",
    avatar: restaurant?.logo_url || null,
    email: user?.email || "admin@sapidite.com",
  }), [user?.email, restaurant?.name, restaurant?.logo_url]);

  const handleNavItemHover = React.useCallback((url: string) => {
    switch (url) {
      case "/admin/dashboard":
        void queryClient.prefetchQuery({
          queryKey: queryKeys.admin.dashboard,
          queryFn: async () => {
            const [menuItems, orders, tables] = await Promise.all([
              menuService.getMenuItems(),
              orderService.getOrders(),
              tableService.getTables(),
            ]);
            return { menuItems, orders, tables };
          },
        });
        break;
      case "/admin/orders":
        void queryClient.prefetchQuery({ queryKey: queryKeys.admin.orders, queryFn: orderService.getOrders });
        break;
      case "/admin/menu":
        if (!restaurant?.id) break;
        void queryClient.prefetchQuery({
          queryKey: queryKeys.admin.menuByRestaurant(restaurant.id),
          queryFn: () => menuService.getAdminMenu(restaurant.id),
        });
        break;
      case "/admin/categories":
        void queryClient.prefetchQuery({
          queryKey: queryKeys.admin.categoriesPage,
          queryFn: async () => {
            const [menuItems, categories] = await Promise.all([menuService.getMenuItems(), menuService.getCategories()]);
            return { menuItems, categories };
          },
        });
        break;
      case "/admin/variants":
        void queryClient.prefetchQuery({ queryKey: queryKeys.admin.variants, queryFn: variantService.getVariants });
        break;
      case "/admin/tables":
        void queryClient.prefetchQuery({ queryKey: queryKeys.admin.tables, queryFn: tableService.getTables });
        break;
      default:
        break;
    }
  }, [queryClient, restaurant?.id]);

  const publicUrl = restaurant?.slug ? `/r/${restaurant.slug}` : "/r/sapidite";

  return (
    <Sidebar collapsible="offcanvas" {...props}>
      <SidebarHeader className="border-b border-[#E8E6E0] p-3">
        <div className="flex min-w-0 items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#E7D9DA] bg-[#F6EFEF] text-[#722F37]">
              {restaurant?.logo_url ? (
                <img src={restaurant.logo_url} alt={`Logo ${restaurant.name}`} className="h-full w-full object-cover" />
              ) : (
                <ChefHat className="h-5 w-5" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-950">{restaurant?.name || "DigiMenu"}</p>
              <p className="mt-0.5 text-xs text-slate-500">Espace administrateur</p>
            </div>
          </div>
          <a
            href={publicUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-[#F1F0EC] hover:text-[#722F37] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#722F37]/30"
            title="Voir le menu public"
            aria-label="Voir le menu public"
          >
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
      </SidebarHeader>
      <SidebarContent className="px-2 py-2">
        <NavMain items={NAV_ITEMS} onItemHover={handleNavItemHover} />
      </SidebarContent>
      <SidebarFooter className="border-t border-[#E8E6E0] p-2">
        <NavUser user={userData} />
      </SidebarFooter>
    </Sidebar>
  );
});

AppSidebar.displayName = "AppSidebar";
