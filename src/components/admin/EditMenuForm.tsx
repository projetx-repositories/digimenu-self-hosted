import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import type { z } from "zod";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Form } from "@/components/ui/form";
import type { Category } from "@/components/menu/CategoryTabs";
import MenuItemCompositionManager from "@/components/admin/MenuItemCompositionManager";
import MenuItemDetailsFields from "@/components/admin/MenuItemDetailsFields";
import MenuItemFormActions from "@/components/admin/MenuItemFormActions";
import MenuItemRecommendationsManager from "@/components/admin/MenuItemRecommendationsManager";
import MenuItemVariantsManager from "@/components/admin/MenuItemVariantsManager";
import { queryKeys } from "@/lib/queryKeys";
import { menuItemSchema } from "@/schemas/forms";
import * as menuRecommendationService from "@/services/menuRecommendationService";
import * as menuService from "@/services/menuService";
import { logger } from "@/utils/logger";

export type AddMenuFormValues = z.infer<typeof menuItemSchema>;

interface EditMenuFormProps {
  categories: Category[];
  restaurantId: string;
  defaultValues?: AddMenuFormValues;
}

const EditMenuForm = ({ categories, restaurantId, defaultValues }: EditMenuFormProps) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const menuItemId = defaultValues?.id ?? "";
  const [recommendedMenuItemIds, setRecommendedMenuItemIds] = useState<string[]>([]);

  const { data: restaurantMenuItems = [] } = useQuery({
    queryKey: [...queryKeys.admin.menu, restaurantId, "recommendation-candidates"],
    queryFn: () => menuService.getMenuItems(restaurantId),
    enabled: Boolean(menuItemId),
  });
  const { data: currentRecommendations } = useQuery({
    queryKey: queryKeys.admin.menuItemRecommendations(menuItemId),
    queryFn: () => menuRecommendationService.getRecommendations(menuItemId),
    enabled: Boolean(menuItemId),
  });

  const form = useForm<AddMenuFormValues>({
    resolver: zodResolver(menuItemSchema),
    defaultValues: defaultValues ? { ...defaultValues, is_signature: defaultValues.is_signature ?? false }
      : { name: "", description: "", price: 0, image: "", categoryId: "", is_signature: false },
  });

  useEffect(() => {
    if (defaultValues) form.reset({ ...defaultValues, is_signature: defaultValues.is_signature ?? false });
  }, [defaultValues, form]);

  useEffect(() => {
    if (currentRecommendations) {
      setRecommendedMenuItemIds(currentRecommendations.map((item) => item.recommendedMenuItemId));
    }
  }, [currentRecommendations]);

  const handleImageChange = (url: string) => {
    if (url) form.clearErrors("image");
    form.setValue("image", url, { shouldDirty: true, shouldTouch: true, shouldValidate: true });
  };

  const onSubmit = async (values: AddMenuFormValues) => {
    try {
      if (!values.id) throw new Error("ID du plat manquant");
      await menuService.updateMenuItem({
        id: values.id,
        name: values.name,
        description: values.description,
        price: values.price,
        image: values.image,
        categoryId: values.categoryId,
        restaurant_id: restaurantId,
        is_signature: values.is_signature,
      });
      await menuRecommendationService.replaceRecommendations(values.id, recommendedMenuItemIds);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.admin.menu }),
        queryClient.invalidateQueries({ queryKey: queryKeys.admin.categories }),
        queryClient.invalidateQueries({ queryKey: queryKeys.admin.categoriesPage }),
        queryClient.invalidateQueries({ queryKey: queryKeys.admin.dashboard }),
        queryClient.invalidateQueries({ queryKey: queryKeys.client.categoriesAndMenu }),
        queryClient.invalidateQueries({ queryKey: queryKeys.client.signatureDishes }),
      ]);
      toast.success("Plat mis à jour avec succès");
      navigate("/admin/menu");
    } catch (error) {
      logger.error("Error updating menu item", { error, menuItemId: values.id });
      toast.error("Impossible d’enregistrer le plat. Réessayez.");
    }
  };

  return (
    <div className="space-y-5 pb-4">
      <Form {...form}>
        <form id="edit-menu-item-form" onSubmit={form.handleSubmit(onSubmit)}>
          <MenuItemDetailsFields form={form} categories={categories} restaurantId={restaurantId} onImageChange={handleImageChange} />
        </form>
      </Form>

      {menuItemId && (
        <section className="space-y-5" aria-label="Options et accompagnements du plat">
          <div className="border-b pb-3">
            <h2 className="text-lg font-semibold">Personnalisation du plat</h2>
            <p className="mt-1 text-sm text-muted-foreground">Composition, suppléments et accords proposés aux clients.</p>
          </div>
          <Card>
            <CardHeader className="border-b pb-4">
              <CardTitle className="text-base">Composition et suppléments</CardTitle>
              <p className="text-sm text-muted-foreground">Associez les options au plat, puis réglez leur facturation et leur sélection dans les groupes ci-dessous. Les associations sont enregistrées immédiatement.</p>
            </CardHeader>
            <CardContent className="pt-5">
              <MenuItemVariantsManager
                menuItemId={menuItemId}
                menuItemName={form.watch("name")}
                onVariantsUpdated={() => queryClient.invalidateQueries({ queryKey: [...queryKeys.admin.menuItemVariants(menuItemId), "composition"] })}
              />
            </CardContent>
          </Card>

          <MenuItemCompositionManager menuItemId={menuItemId} menuItemName={form.watch("name")} />

          <Card>
            <CardContent className="pt-6">
              <MenuItemRecommendationsManager
                menuItemId={menuItemId}
                restaurantId={restaurantId}
                items={restaurantMenuItems}
                value={recommendedMenuItemIds}
                onChange={setRecommendedMenuItemIds}
              />
              <p className="mt-3 text-xs text-muted-foreground">Les accompagnements seront enregistrés avec les informations du plat.</p>
            </CardContent>
          </Card>
        </section>
      )}

      <MenuItemFormActions formId="edit-menu-item-form" mode="edit" isSubmitting={form.formState.isSubmitting} />
    </div>
  );
};

export default EditMenuForm;
