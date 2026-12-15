import * as z from "zod";
import { validateCustomerPhone } from "@/utils/validators";

const isValidMenuImageReference = (value: string) => {
  // Local public assets (for example `/images/dish.png`) are used by some
  // imported/demo menus; protocol-relative and non-HTTP schemes stay invalid.
  if (value.startsWith("/") && !value.startsWith("//") && !value.includes("\\")) {
    return true;
  }

  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
};

export const menuItemSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(2, { message: "Le nom doit contenir au moins 2 caractères" }),
  description: z.string().min(10, { message: "La description doit contenir au moins 10 caractères" }),
  price: z.coerce.number().min(1, { message: "Le prix doit être supérieur à 0" }),
  image: z.string().refine(isValidMenuImageReference, {
    message: "L'URL de l'image n'est pas valide",
  }),
  categoryId: z.string({ required_error: "La catégorie est requise" }),
  is_signature: z.boolean().default(false),
});

export const categorySchema = z.object({
  id: z.string().optional(),
  name: z.string().min(2, { message: "Le nom doit contenir au moins 2 caractères" }),
  order: z.coerce.number().int().min(0, { message: "L'ordre doit être un nombre positif" }),
});

export const variantFormSchema = z.object({
  name: z.string().min(2, { message: "Le nom doit contenir au moins 2 caractères" }),
  price: z.number().min(0, { message: "Le prix doit être positif ou nul" }),
  category: z.string().min(1, { message: "Veuillez sélectionner une catégorie" }),
});

export const orderFormSchema = z
  .object({
    name: z.string().min(2, { message: "Le nom doit contenir au moins 2 caractères" }),
    phone: z
      .string()
      .min(8, { message: "Numéro de téléphone invalide" })
      .refine((phone) => validateCustomerPhone(phone), {
        message: "Vérifiez le numéro et son indicatif.",
      }),
    address: z.string().optional(),
    notes: z.string().optional(),
    clientId: z.string().min(1, { message: "Rechargez la page pour commander." }),
    deliveryMethod: z.enum(["pickup", "delivery", "dine_in"], {
      required_error: "Mode de commande requis",
    }),
  })
  .superRefine((values, ctx) => {
    if (values.deliveryMethod === "delivery" && (!values.address || values.address.trim().length < 10)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["address"],
        message: "Adresse requise pour la livraison (minimum 10 caractères)",
      });
    }
  });

export const adminLoginSchema = z.object({
  email: z.string().email("Adresse e-mail invalide"),
  password: z.string().min(6, "Le mot de passe doit contenir au moins 6 caractères"),
});

export const contactFormSchema = z.object({
  name: z.string().min(2, { message: "Le nom doit contenir au moins 2 caractères" }),
  email: z.string().email({ message: "Email invalide" }),
  phone: z
    .string()
    .min(8, { message: "Numéro de téléphone invalide" })
    .refine((phone) => validateCustomerPhone(phone), {
      message: "Vérifiez le numéro et son indicatif.",
    }),
  message: z.string().min(10, { message: "Le message doit contenir au moins 10 caractères" }),
});
