import type { UseFormReturn } from "react-hook-form";
import type { z } from "zod";
import { ImageIcon } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage,
} from "@/components/ui/form";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import UploadWidget from "@/components/menu/UploadWidget";
import type { Category } from "@/components/menu/CategoryTabs";
import { menuItemSchema } from "@/schemas/forms";

type MenuItemFormValues = z.infer<typeof menuItemSchema>;

interface MenuItemDetailsFieldsProps {
  form: UseFormReturn<MenuItemFormValues>;
  categories: Category[];
  restaurantId: string;
  onImageChange: (url: string) => void;
}

const MenuItemDetailsFields = ({ form, categories, restaurantId, onImageChange }: MenuItemDetailsFieldsProps) => {
  const name = form.watch("name");
  const price = form.watch("price");
  const image = form.watch("image");
  const category = categories.find((item) => item.id === form.watch("categoryId"))?.name;

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(280px,340px)]">
      <Card>
        <CardHeader className="border-b pb-4">
          <CardTitle className="text-lg">Informations du plat</CardTitle>
          <p className="text-sm text-muted-foreground">Les informations visibles sur votre carte client.</p>
        </CardHeader>
        <CardContent className="space-y-5 pt-6">
          <FormField control={form.control} name="name" render={({ field }) => (
            <FormItem>
              <FormLabel>Nom du plat</FormLabel>
              <FormControl><Input placeholder="Ex. Poulet braisé" {...field} /></FormControl>
              <FormMessage />
            </FormItem>
          )} />

          <div className="grid gap-5 sm:grid-cols-2">
            <FormField control={form.control} name="categoryId" render={({ field }) => (
              <FormItem>
                <FormLabel>Catégorie</FormLabel>
                <Select onValueChange={field.onChange} value={field.value || undefined}>
                  <FormControl><SelectTrigger><SelectValue placeholder="Choisir une catégorie" /></SelectTrigger></FormControl>
                  <SelectContent>
                    {categories.map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="price" render={({ field }) => (
              <FormItem>
                <FormLabel>Prix en FCFA</FormLabel>
                <FormControl>
                  <Input type="number" min="1" step="1" placeholder="0" {...field}
                    onChange={(event) => field.onChange(event.target.valueAsNumber || 0)} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )} />
          </div>

          <FormField control={form.control} name="description" render={({ field }) => (
            <FormItem>
              <FormLabel>Description</FormLabel>
              <FormControl><Textarea placeholder="Décrivez ce plat pour vos clients" rows={4} {...field} /></FormControl>
              <FormMessage />
            </FormItem>
          )} />

          <FormField control={form.control} name="is_signature" render={({ field }) => (
            <FormItem className="flex items-center justify-between gap-4 rounded-md border p-4">
              <div className="space-y-1">
                <FormLabel>Plat signature</FormLabel>
                <FormDescription>Mettre ce plat en avant sur la page du restaurant.</FormDescription>
              </div>
              <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} aria-label="Plat signature" /></FormControl>
            </FormItem>
          )} />
        </CardContent>
      </Card>

      <aside className="space-y-5 lg:sticky lg:top-6">
        <Card>
          <CardHeader className="border-b pb-4"><CardTitle className="text-base">Photo du plat</CardTitle></CardHeader>
          <CardContent className="space-y-3 pt-5">
            <UploadWidget restaurantId={restaurantId} currentImageUrl={image} onUploadSuccess={onImageChange} />
            <FormField control={form.control} name="image" render={() => <FormItem><FormMessage /></FormItem>} />
            <p className="text-xs text-muted-foreground">Une image nette aide les clients à reconnaître le plat.</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="border-b pb-4"><CardTitle className="text-base">Aperçu sur la carte</CardTitle></CardHeader>
          <CardContent className="pt-5">
            <div className="flex items-start gap-3">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted">
                {image ? <img src={image} alt="" className="h-full w-full object-cover" /> : <ImageIcon className="h-5 w-5 text-muted-foreground" aria-hidden="true" />}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{name.trim() || "Nom du plat"}</p>
                <p className="text-xs text-muted-foreground">{category || "Catégorie à choisir"}</p>
                <p className="mt-1 text-sm font-medium">{price > 0 ? `${price.toLocaleString("fr-FR")} FCFA` : "Prix à renseigner"}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </aside>
    </div>
  );
};

export default MenuItemDetailsFields;
