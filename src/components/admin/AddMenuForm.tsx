import React from "react";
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
import { useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryKeys";
import { logger } from "@/utils/logger";
import { menuItemSchema } from "@/schemas/forms";
import { Switch } from "@/components/ui/switch";

export type AddMenuFormValues = z.infer<typeof menuItemSchema>;

interface AddMenuItemFormProps {
  categories: Category[];
  restaurantId: string;
}

const AddMenuForm: React.FC<AddMenuItemFormProps> = ({ 
  categories,
  restaurantId,
}) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const categoryOptions = Array.isArray(categories) ? categories : [];

  const form = useForm<AddMenuFormValues>({
    resolver: zodResolver(menuItemSchema),
    defaultValues:{
      name: "",
      description: "",
      price: 0,
      image: "",
      categoryId: "",
      is_signature: false,
    },
  });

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
        toast.error("Erreur lors de l'ajout du plat");
      }
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Informations du plat</CardTitle>
        </CardHeader>
        <CardContent>
          {categoryOptions.length === 0 && (
            <div className="mb-6 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <p className="font-semibold">Aucune catégorie existante</p>
                <p className="text-amber-700">Vous devez créer au moins une catégorie avant de pouvoir ajouter un plat.</p>
              </div>
              <Button
                type="button"
                variant="outline"
                className="bg-white border-amber-300 hover:bg-amber-100 text-amber-900 text-xs shrink-0"
                onClick={() => navigate("/admin/categories")}
              >
                Créer une catégorie
              </Button>
            </div>
          )}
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
        <div className="flex justify-between gap-4 pt-6">
            <Button
              type="submit"
              disabled={form.formState.isSubmitting}
              className="w-full bg-sapidite-or hover:bg-sapidite-marron"
            >
              {form.formState.isSubmitting ? "Enregistrement..." :  "Ajouter au menu"}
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
            <div className="mt-6 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4">
              <h3 className="font-semibold text-slate-900">Options du plat</h3>
              <p className="mt-1 text-sm text-slate-600">
                Enregistrez d’abord le plat. Dans sa modification, vous pourrez associer sa composition incluse, ses suppléments payants et des accompagnements conseillés. Ces réglages fonctionnent avec tous les thèmes client.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      
    </div>
  );
};

export default AddMenuForm;
