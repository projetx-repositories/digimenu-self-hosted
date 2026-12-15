import React, { useState } from "react";
import { UseFormReturn } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { OrderFormValues } from "@/utils/orderFormValidation";
import DeliveryMethodSelector from "./DeliveryMethodSelector";
import { TableContext } from "@/hooks/useTableContext";
import { env } from "@/config/env";
import { SUPPORTED_DIAL_CODES, validateCustomerPhone } from "@/utils/validators";

interface OrderFormFieldsProps {
  form: UseFormReturn<OrderFormValues>;
  tableContext: TableContext;
  availableMethods: {
    pickup: boolean;
    delivery: boolean;
    dine_in: boolean;
  };
  isSubmitting: boolean;
}

const OrderFormFields: React.FC<OrderFormFieldsProps> = ({
  form,
  tableContext,
  availableMethods,
  isSubmitting,
}) => {
  const [dialCode, setDialCode] = useState<string>(env.phone.defaultDialCode || "+242");
  const phoneValue = form.watch("phone");
  const isPhoneValid = phoneValue ? validateCustomerPhone(phoneValue) : true;
  const activeDialOption =
    SUPPORTED_DIAL_CODES.find((opt) => opt.code === dialCode) || SUPPORTED_DIAL_CODES[0];
  const localDigits = (phoneValue || "").startsWith(dialCode)
    ? (phoneValue || "").slice(dialCode.length)
    : (phoneValue || "").replace(/^\+\d{1,3}/, "");

  return (
    <>
      <FormField
        control={form.control}
        name="name"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Nom et prénom</FormLabel>
            <FormControl>
              <Input placeholder="Votre nom complet" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="phone"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Téléphone</FormLabel>
            <div className={`flex min-h-11 items-center overflow-hidden rounded-md border bg-background focus-within:ring-2 focus-within:ring-ring ${!isPhoneValid && phoneValue ? "border-red-500" : "border-input"}`}>
                <label className="flex h-full shrink-0 items-center gap-2 border-r border-input px-3 text-sm text-muted-foreground">
                  <span aria-hidden="true">{activeDialOption.flag}</span>
                  <span className="sr-only">Indicatif pays</span>
                  <select
                    aria-label="Indicatif pays"
                    value={dialCode}
                    onChange={(event) => {
                      const nextDial = event.target.value;
                      setDialCode(nextDial);
                      if (localDigits) {
                        field.onChange(`${nextDial}${localDigits.replace(/\D/g, "")}`);
                      }
                    }}
                    className="h-10 bg-transparent font-medium text-foreground focus:outline-none"
                  >
                    {SUPPORTED_DIAL_CODES.map((opt) => (
                      <option key={opt.code} value={opt.code}>
                        {opt.code}
                      </option>
                    ))}
                  </select>
                </label>
                <FormControl><Input
                  type="tel"
                  autoComplete="tel-national"
                  inputMode="tel"
                  placeholder="06 123 45 67"
                  value={localDigits}
                  onChange={(event) => {
                    const raw = event.target.value.trim();
                    if (raw.startsWith("+")) {
                      const matched = SUPPORTED_DIAL_CODES.find((opt) => raw.startsWith(opt.code));
                      if (matched) {
                        setDialCode(matched.code);
                      }
                      field.onChange(`+${raw.replace(/\D/g, "")}`);
                      return;
                    }
                    const digits = raw.replace(/\D/g, "");
                    field.onChange(digits ? `${dialCode}${digits}` : "");
                  }}
                  onBlur={field.onBlur}
                  name={field.name}
                  ref={field.ref}
                  className="border-0 shadow-none focus-visible:ring-0"
                /></FormControl>
              </div>
            {!isPhoneValid && phoneValue && (
              <p className="text-sm text-red-600 mt-1">
                Utilisez un format valide.<br />
                Exemple : {dialCode} 06 123 45 67
              </p>
            )}
            <FormMessage />
          </FormItem>
        )}
      />

      {/* Sélecteur de mode de livraison - toujours affiché */}
      { Object.values(availableMethods).filter(Boolean).length === 1 ?
        "" :
        <FormField
        control={form.control}
        name="deliveryMethod"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Mode de commande</FormLabel>
            <FormControl>
              <DeliveryMethodSelector
                value={field.value || 'pickup'}
                onChange={field.onChange}
                availableMethods={availableMethods}
                disabled={isSubmitting}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />}

      { form.watch("deliveryMethod") === 'delivery' ? <FormField
        control={form.control}
        name="address"
        render={({ field }) => (
          <FormItem>
            <FormLabel>
              Adresse (requis pour la livraison)
            </FormLabel>
            <FormControl>
              <Textarea 
                placeholder="Votre adresse pour nous aider à vous localiser" 
                {...field} 
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      /> : ""}

      <FormField
        control={form.control}
        name="notes"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Notes spéciales (optionnel)</FormLabel>
            <FormControl>
              <Textarea
                placeholder="Instructions spéciales, allergies, etc."
                {...field}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </>
  );
};

export default OrderFormFields;
