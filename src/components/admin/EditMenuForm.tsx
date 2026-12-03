import React, { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Category } from "../menu/CategoryTabs";
import { toast } from "sonner";
import UploadWidget from "../menu/UploadWidget";
import { useNavigate } from "react-router-dom";
import * as menuService from '@/services/menuService';
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryKeys";
import { logger } from "@/utils/logger";
import { menuItemSchema } from "@/schemas/forms";
import { Switch } from "@/components/ui/switch";
import MenuItemCompositionManager from "@/components/admin/MenuItemCompositionManager";
import MenuItemRecommendationsManager from "@/components/admin/MenuItemRecommendationsManager";
import MenuItemVariantsManager from "@/components/admin/MenuItemVariantsManager";
import * as menuRecommendationService from "@/services/menuRecommendationService";

export type AddMenuFormValues = z.infer<typeof menuItemSchema>;

interface AddMenuItemFormProps {
  categories: Category[];
  restaurantId: string;
  defaultValues?: AddMenuFormValues;
}

const EditMenuForm: React.FC<AddMenuItemFormProps> = ({ 
  categories, restaurantId, defaultValues
}) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const categoryOptions = Array.isArray(categories) ? categories : [];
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
    defaultValues: defaultValues ? {
      ...defaultValues,
      is_signature: defaultValues.is_signature ?? false,
    } : {
      name: "",
      description: "",
      price: 0,
      image: "",
      categoryId: "",
      is_signature: false,
    },
  });

  useEffect(() => {
    if (!defaultValues) {
      return;
    }

    form.reset({
      ...defaultValues,
      is_signature: defaultValues.is_signature ?? false,
    });
  }, [defaultValues, form]);

  useEffect(() => {
    if (!currentRecommendations) return;
    setRecommendedMenuItemIds(
      currentRecommendations.map((recommendation) => recommendation.recommendedMenuItemId),
    );
  }, [currentRecommendations]);

  const handleImageChange = (url: string) => {
    if (url) {
      form.clearErrors("image");
    }

    form.setValue("image", url, {
      shouldDirty: true,
      shouldTouch: true,
      shouldValidate: true,
    });
  };

  const onSubmit = async (values: AddMenuFormValues) => {
    try {
        if (!values.id) {
        throw new Error("ID du plat manquant");
        }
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
        toast.error("Erreur lors de la mise à jour du plat");
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Informations du plat</CardTitle>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nom du plat</FormLabel>
                    <FormControl>
                      <Input placeholder="Ex: Poulet Moambé" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

            <FormField
              control={form.control}
              name="categoryId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Catégorie</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value || undefined}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Sélectionner une catégorie" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {categoryOptions.map((category) => (
                        <SelectItem key={category.id} value={category.id}>
                          {category.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Textarea placeholder="Décrivez ce plat..." rows={3} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="price"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Prix (FCFA)</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      placeholder="0"
                      {...field}
                      onChange={(e) => field.onChange(e.target.valueAsNumber || 0)}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="is_signature"
              render={({ field }) => (
                <FormItem className="flex items-center justify-between rounded-lg border p-4">
                  <div className="space-y-1">
                    <FormLabel>Plat signature</FormLabel>
                    <FormDescription>
                      Mettre ce plat en avant sur la page d’accueil du restaurant.
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                  </FormControl>
                </FormItem>
              )}
            />
            <UploadWidget
              currentImageUrl={form.watch("image")}
              onUploadSuccess={handleImageChange}
            />
            {!form.watch("image") && (
              <FormField
                control={form.control}
                name="image"
                render={() => (
                  <FormItem>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}
        
        {/* Navigation */}
        <div className="flex flex-col-reverse gap-3 pt-6 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={form.formState.isSubmitting}
              onClick={() => navigate("/admin/menu")}
            >
              Annuler
            </Button>
            <Button
              type="submit"
              disabled={form.formState.isSubmitting}
              className="bg-sapidite-or hover:bg-sapidite-marron sm:min-w-52"
            >
              {form.formState.isSubmitting ? "Enregistrement..." :  "Enregistrer les modifications"}
            </Button>
          
        </div>
      </form>

          </Form>
        </CardContent>
      </Card>
      <Card className="h-96">
        <CardHeader>
          <CardTitle>Informations renseignées</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <p><strong>Nom:</strong> {form.watch("name")}</p>
            <p><strong>Description:</strong> {form.watch("description")}</p>
            <p><strong>Prix:</strong> {form.watch("price")} FCFA</p>
            <p><strong>Plat signature:</strong> {form.watch("is_signature") ? "Oui" : "Non"}</p>
            <p><strong>Image:</strong></p>
            {form.watch("image") && (
              <img
                src={form.watch("image")}
                alt="Résumé"
                className="max-h-40 object-cover rounded-md"
              />
            )}
          </div>
        </CardContent>
      </Card>
      </div>

      {menuItemId && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>1. Composition et suppléments</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="mb-4 text-sm text-muted-foreground">
                Associez les ingrédients et extras au plat. Utilisez des catégories distinctes, par exemple « Ingrédients » et « Suppléments », puis choisissez leur type de facturation dans la section suivante.
              </p>
              <MenuItemVariantsManager
                menuItemId={menuItemId}
                menuItemName={form.watch("name")}
                onVariantsUpdated={() =>
                  queryClient.invalidateQueries({
                    queryKey: [...queryKeys.admin.menuItemVariants(menuItemId), "composition"],
                  })
                }
              />
            </CardContent>
          </Card>

          <MenuItemCompositionManager
            menuItemId={menuItemId}
            menuItemName={form.watch("name")}
          />

          <Card>
            <CardContent className="pt-6">
              <p className="mb-4 text-sm text-muted-foreground">
                Les accompagnements sont des plats ou boissons séparés : leur prix s’ajoute au panier uniquement si le client les choisit.
              </p>
              <MenuItemRecommendationsManager
                menuItemId={menuItemId}
                restaurantId={restaurantId}
                items={restaurantMenuItems}
                value={recommendedMenuItemIds}
                onChange={setRecommendedMenuItemIds}
              />
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
};

export default EditMenuForm;
