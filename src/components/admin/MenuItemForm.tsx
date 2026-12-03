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
import { MenuItem } from "../menu/MenuItemCard";
import UploadWidget from "../menu/UploadWidget";
import { menuItemSchema } from "@/schemas/forms";
import { Switch } from "@/components/ui/switch";

export type MenuItemFormValues = z.infer<typeof menuItemSchema>;

interface MenuItemFormProps {
  categories: Category[];
  onSubmit: (values: MenuItemFormValues) => void;
  initialData?: MenuItem;
  isSubmitting?: boolean;
}

const MenuItemForm: React.FC<MenuItemFormProps> = ({ 
  categories, 
  onSubmit, 
  initialData,
  isSubmitting = false
}) => {
  const [step, setStep] = useState(1);
  const totalSteps = 4;
  const categoryOptions = Array.isArray(categories) ? categories : [];

  const form = useForm<MenuItemFormValues>({
    resolver: zodResolver(menuItemSchema),
    defaultValues: initialData ? {
      ...initialData,
      is_signature: initialData.is_signature ?? false,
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
    if (!initialData) {
      return;
    }

    form.reset({
      ...initialData,
      is_signature: initialData.is_signature ?? false,
    });
  }, [form, initialData]);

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

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        {step === 1 && (
          <>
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
          </>
        )}

        {step === 2 && (
          <>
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
                      Mettre ce plat en avant sur la page d’accueil.
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                  </FormControl>
                </FormItem>
              )}
            />
          </>
        )}

        {step === 3 && (
          <>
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
          </>
        )}

        {step === 4 && (
          <div className="space-y-2">
            <p><strong>Nom:</strong> {form.watch("name")}</p>
            <p><strong>Description:</strong> {form.watch("description")}</p>
            <p><strong>Prix:</strong> {form.watch("price")} FCFA</p>
            <p><strong>Catégorie:</strong> {form.watch("categoryId")}</p>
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
        )}

        {/* Navigation */}
        <div className="flex justify-between gap-4 pt-6">
          {step > 1 && (
            <Button type="button" onClick={() => setStep((s) => s - 1)}>
              Précédent
            </Button>
          )}
          {step < totalSteps ? (
            <Button type="button" onClick={() => setStep((s) => s + 1)}>
              Suivant
            </Button>
          ) : (
            <Button
              type="submit"
              disabled={isSubmitting}
              className="w-full bg-sapidite-or hover:bg-sapidite-marron"
            >
              {isSubmitting ? "Enregistrement..." : initialData ? "Mettre à jour" : "Ajouter au menu"}
            </Button>
          )}
        </div>
      </form>
    </Form>
  );
};

export default MenuItemForm;
