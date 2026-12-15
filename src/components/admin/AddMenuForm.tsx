import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import type { Category } from "@/components/menu/CategoryTabs";
import MenuItemDetailsFields from "@/components/admin/MenuItemDetailsFields";
import MenuItemFormActions from "@/components/admin/MenuItemFormActions";
import { queryKeys } from "@/lib/queryKeys";
import { menuItemSchema } from "@/schemas/forms";
import * as menuService from "@/services/menuService";
import { logger } from "@/utils/logger";

export type AddMenuFormValues = z.infer<typeof menuItemSchema>;

interface AddMenuItemFormProps {
  categories: Category[];
  restaurantId: string;
}

const AddMenuForm = ({ categories, restaurantId }: AddMenuItemFormProps) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const categoryOptions = Array.isArray(categories) ? categories : [];
  const form = useForm<AddMenuFormValues>({
    resolver: zodResolver(menuItemSchema),
    defaultValues: { name: "", description: "", price: 0, image: "", categoryId: "", is_signature: false },
  });

  const handleImageChange = (url: string) => {
    if (url) form.clearErrors("image");
    form.setValue("image", url, { shouldDirty: true, shouldTouch: true, shouldValidate: true });
  };

  const onSubmit = async (values: AddMenuFormValues) => {
    try {
      const createdMenuItem = await menuService.createMenuItem({
        name: values.name,
        description: values.description,
        price: values.price,
        image: values.image,
        categoryId: values.categoryId,
        is_signature: values.is_signature,
      }, restaurantId);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.admin.menu }),
        queryClient.invalidateQueries({ queryKey: queryKeys.admin.categories }),
        queryClient.invalidateQueries({ queryKey: queryKeys.admin.categoriesPage }),
        queryClient.invalidateQueries({ queryKey: queryKeys.admin.dashboard }),
        queryClient.invalidateQueries({ queryKey: queryKeys.client.categoriesAndMenu }),
        queryClient.invalidateQueries({ queryKey: queryKeys.client.signatureDishes }),
      ]);
      toast.success("Plat ajouté avec succès");
      navigate(`/admin/menu/edit/${createdMenuItem.id}`);
    } catch (error) {
      logger.error("Error adding menu item", { error });
      toast.error("Impossible d’ajouter le plat. Réessayez.");
    }
  };

  return (
    <div className="pb-4">
      {categoryOptions.length === 0 && (
        <div className="mb-5 flex flex-col gap-3 rounded-md border border-amber-200 bg-amber-50 p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-medium text-amber-950">Créez d’abord une catégorie</p>
            <p className="text-amber-900">Un plat doit appartenir à une catégorie pour apparaître sur la carte.</p>
          </div>
          <Button type="button" variant="outline" className="shrink-0" onClick={() => navigate("/admin/categories")}>Créer une catégorie</Button>
        </div>
      )}
      <Form {...form}>
        <form id="add-menu-item-form" onSubmit={form.handleSubmit(onSubmit)}>
          <MenuItemDetailsFields form={form} categories={categoryOptions} restaurantId={restaurantId} onImageChange={handleImageChange} />
        </form>
      </Form>
      <section className="mt-5 rounded-md border bg-background px-5 py-4" aria-labelledby="menu-options-next-step">
        <h2 id="menu-options-next-step" className="text-sm font-semibold">Options du plat</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Enregistrez d’abord le plat. Vous pourrez ensuite ajouter sa composition, ses suppléments et ses accompagnements conseillés. Ces options sont disponibles avec tous les thèmes client.
        </p>
      </section>
      <MenuItemFormActions formId="add-menu-item-form" mode="add" isSubmitting={form.formState.isSubmitting} disabled={categoryOptions.length === 0} />
    </div>
  );
};

export default AddMenuForm;
