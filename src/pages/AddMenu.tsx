import AddMenuForm from "@/components/admin/AddMenuForm";
import MenuFormLoadingSkeleton from "@/components/admin/MenuFormLoadingSkeleton";
import { Category } from "@/components/menu/CategoryTabs";
import * as menuService from '@/services/menuService';
import { queryKeys } from "@/lib/queryKeys";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import PageLayout from "@/components/layouts/PageLayout";
import { Button } from "@/components/ui/button";
import { ArrowLeft, UtensilsCrossed } from "lucide-react";
import { Link } from "react-router-dom";

const AddMenuPage = () => {
    const { isAdmin, isAdminLoading, restaurantId } = useAuth();

    const { data: categories = [], isLoading } = useQuery<Category[]>({
      queryKey: [queryKeys.admin.categories, restaurantId],
      queryFn: () => menuService.getCategories(restaurantId || undefined),
      enabled: isAdmin,
    });

    const categoryOptions = Array.isArray(categories) ? categories : [];

    if (isLoading || isAdminLoading) {
      return <MenuFormLoadingSkeleton />;
    }

    return (
      <PageLayout
        title="Ajouter un plat"
        description="Créez un nouveau plat et configurez ses informations."
        icon={UtensilsCrossed}
        action={
          <Button asChild variant="outline">
            <Link to="/admin/menu">
              <ArrowLeft className="h-4 w-4" />
              Retour au menu
            </Link>
          </Button>
        }
      >
        <AddMenuForm categories={categoryOptions} restaurantId={restaurantId!} />
      </PageLayout>
    );
};

export default AddMenuPage;
