
import CategoriesTab from "@/components/admin/CategoriesTab";
import { CategoryFormValues } from "@/components/admin/CategoryForm";
import CategoriesLoadingSkeleton from "@/components/admin/CategoriesLoadingSkeleton";
import { useCRUDOperations } from "@/hooks/useCRUDOperations";
import * as menuService from '@/services/menuService';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from "@/lib/queryKeys";
import { useAuth } from "@/contexts/AuthContext";

const CategoriesPage = () => {
    const { isAdmin } = useAuth();
    const queryClient = useQueryClient();
    
    const { data, isLoading } = useQuery({
        queryKey: queryKeys.admin.categoriesPage,
        queryFn: async () => {
            const [menuItems, categories] = await Promise.all([
                menuService.getMenuItems(),
                menuService.getCategories(),
            ]);
            return { menuItems, categories };
        },
        enabled: isAdmin,
    });

    const refresh = async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.admin.categoriesPage }),
        queryClient.invalidateQueries({ queryKey: queryKeys.admin.categories }),
        queryClient.invalidateQueries({ queryKey: queryKeys.admin.menu }),
        queryClient.invalidateQueries({ queryKey: queryKeys.client.categoriesAndMenu }),
      ]);
    };

    const { handleCreate, handleUpdate, handleDelete } = useCRUDOperations({
        create: (values: CategoryFormValues) => menuService.createCategory({
            name: values.name,
            order: values.order,
        }),
        update: (values: CategoryFormValues) => {
            if (!values.id) throw new Error("ID de la catégorie manquant");
            return menuService.updateCategory({
                id: values.id,
                name: values.name,
                order: values.order,
            });
        },
        delete: menuService.deleteCategory,
        onSuccess: refresh
    });

    return isLoading || !data ? (
        <CategoriesLoadingSkeleton count={6} />
    ) : (
        <CategoriesTab
            categories={data.categories}
            menuItems={data.menuItems}
            onAddCategory={(values) => handleCreate(values, "Catégorie ajoutée avec succès")}
            onUpdateCategory={(values) => handleUpdate(values, "Catégorie mise à jour avec succès")}
            onDeleteCategory={(id) => handleDelete(id, "Catégorie supprimée avec succès")}
        />
    );
};

export default CategoriesPage;
