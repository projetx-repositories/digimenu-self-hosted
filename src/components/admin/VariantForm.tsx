
import React from "react";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Variant } from "@/types/variant";
import { variantFormSchema } from "@/schemas/forms";

export type VariantFormValues = z.infer<typeof variantFormSchema>;

interface VariantFormProps {
  onSubmit: (values: VariantFormValues) => Promise<boolean>;
  initialData?: Variant;
  isSubmitting?: boolean;
}

const CATEGORIES = [
  "Accompagnement",
  "Sauce",
  "Boisson",
  "Dessert",
  "Extra"
];

const VariantForm: React.FC<VariantFormProps> = ({ onSubmit, initialData, isSubmitting = false }) => {
  const form = useForm<VariantFormValues>({
    resolver: zodResolver(variantFormSchema),
    defaultValues: {
      name: initialData?.name || "",
      price: initialData?.price || 0,
      category: initialData?.category || "Accompagnement",
    },
  });

  const handleSubmit = async (values: VariantFormValues) => {
    const wasSaved = await onSubmit(values);
    if (!initialData && wasSaved) {
      form.reset();
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Nom du variant</FormLabel>
              <FormControl>
                <Input placeholder="Ex: Frites, Sauce BBQ..." {...field} />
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
                  onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="category"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Catégorie</FormLabel>
              <Select onValueChange={field.onChange} value={field.value || undefined}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Sélectionnez une catégorie" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {CATEGORIES.map((category) => (
                    <SelectItem key={category} value={category}>
                      {category}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button
          type="submit"
          className="w-full"
          disabled={isSubmitting}
        >
          {isSubmitting ? "Enregistrement..." : `${initialData ? "Modifier" : "Ajouter"} le variant`}
        </Button>
      </form>
    </Form>
  );
};

export default VariantForm;
