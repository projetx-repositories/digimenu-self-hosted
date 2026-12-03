import MenuFormLoadingSkeleton from "@/components/admin/MenuFormLoadingSkeleton";
import { Category } from "@/components/menu/CategoryTabs";
import * as menuService from '@/services/menuService';
import EditMenuForm from "@/components/admin/EditMenuForm";
import { useParams } from "react-router-dom";
import { MenuItem } from "@/components/menu/MenuItemCard";
import { queryKeys } from "@/lib/queryKeys";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import PageLayout from "@/components/layouts/PageLayout";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Pencil } from "lucide-react";
import { Link } from "react-router-dom";

const EditMenuPage = () => {
  const { isAdmin, isAdminLoading, restaurantId } = useAuth();
  const { menuId } = useParams<{ menuId: string }>();

  const { data: categories = [] } = useQuery<Category[]>({
    queryKey: [queryKeys.admin.categories, restaurantId],
    queryFn: () => menuService.getCategories(restaurantId || undefined),
    enabled: isAdmin,
  });
  const categoryOptions = Array.isArray(categories) ? categories : [];

  const { data: menuItem, isLoading } = useQuery<MenuItem | null>({
    queryKey: queryKeys.admin.menuItem(menuId ?? ""),
    queryFn: () => {
      if (!menuId) {
        return Promise.resolve(null);
      }
      return menuService.getMenuItemById(menuId);
    },
    enabled: isAdmin,
  });

  if (isLoading || isAdminLoading) {
    return <MenuFormLoadingSkeleton />;
  }

  if (!menuItem) {
    return (
      <div className="p-8 text-center text-muted-foreground">
        Plat introuvable ou vous n'avez pas l'autorisation d'y accéder.
      </div>
    );
  }

  return (
    <PageLayout
      title="Modifier le plat"
      description="Mettez à jour les informations, le prix et l’image du plat."
      icon={Pencil}
      action={
        <Button asChild variant="outline">
          <Link to="/admin/menu">
            <ArrowLeft className="h-4 w-4" />
            Retour au menu
          </Link>
        </Button>
      }
    >
      <EditMenuForm
        categories={categoryOptions}
        restaurantId={restaurantId!}
        defaultValues={menuItem}
      />
    </PageLayout>
  );
};

export default EditMenuPage;
