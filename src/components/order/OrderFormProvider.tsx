
import React, { useEffect, useMemo, useCallback } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form } from "@/components/ui/form";
import { useTableContext } from "@/hooks/useTableContext";
import { useDeliverySettings } from "@/hooks/useDeliverySettings";
import { useClientId } from "@/hooks/useClientId";
import { orderFormSchema, OrderFormValues } from "@/utils/orderFormValidation";
import { logger } from "@/utils/logger";
import { usePerformanceMonitoring } from "@/hooks/usePerformanceMonitoring";
import { useFormPersistence } from "@/hooks/persistence/useFormPersistence";
import { useTenant } from "@/contexts/TenantContext";

interface OrderFormProviderProps {
  children: (props: {
    form: ReturnType<typeof useForm<OrderFormValues>>;
    tableContext: ReturnType<typeof useTableContext>;
    deliverySettings: ReturnType<typeof useDeliverySettings>;
    clientId: string | null;
    clientError: string | null;
    retryClient: () => void;
    isLoading: boolean;
    availableMethods: {
      pickup: boolean;
      delivery: boolean;
      dine_in: boolean;
    };
    getDefaultDeliveryMethod: () => 'pickup' | 'delivery' | 'dine_in';
  }) => React.ReactNode;
}

const OrderFormProvider: React.FC<OrderFormProviderProps> = ({ children }) => {
  usePerformanceMonitoring('OrderFormProvider');
  const { restaurant, isLoading: tenantLoading } = useTenant();
  const { clientId, isLoading: clientLoading, error: clientError, retry: retryClient } = useClientId();
  const tableContext = useTableContext();
  const deliverySettingsData = useDeliverySettings(restaurant?.id);
  const { settings: deliverySettings, isLoading: settingsLoading } = deliverySettingsData;

  const getDefaultDeliveryMethod = useCallback((): 'pickup' | 'delivery' | 'dine_in' => {
    if (tableContext.isTableOrder && deliverySettings?.dine_in_enabled) {
      return 'dine_in';
    }
    
    if (deliverySettings?.pickup_enabled) return 'pickup';
    if (deliverySettings?.delivery_enabled) return 'delivery';
    if (deliverySettings?.dine_in_enabled) return 'dine_in';
    
    return 'pickup';
  }, [tableContext.isTableOrder, deliverySettings?.pickup_enabled, deliverySettings?.delivery_enabled, deliverySettings?.dine_in_enabled]);

  const form = useForm<OrderFormValues>({
    resolver: zodResolver(orderFormSchema),
    defaultValues: {
      name: "",
      phone: "",
      address: "",
      notes: "",
      clientId: "",
      deliveryMethod: getDefaultDeliveryMethod(),
    },
  });

  // Persistance locale des infos client (nom/téléphone)
  const { saveFormData, getDraft } = useFormPersistence("orderForm", 2000);

  // Restaurer le brouillon s'il existe
  useEffect(() => {
    const draft = getDraft();
    if (draft) {
      if (typeof draft.name === 'string') form.setValue('name', draft.name);
      if (typeof draft.phone === 'string') form.setValue('phone', draft.phone);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sauvegarder automatiquement lors des changements de champs ciblés
  useEffect(() => {
    const subscription = form.watch((value, info) => {
      if (info.name === 'name' || info.name === 'phone') {
        saveFormData({
          name: value.name || '',
          phone: value.phone || ''
        });
      }
    });
    return () => subscription.unsubscribe();
  }, [form, saveFormData]);

  useEffect(() => {
    if (clientId && !clientLoading) {
      form.setValue("clientId", clientId);
    }
  }, [clientId, clientLoading, form]);

  useEffect(() => {
    if (!settingsLoading && deliverySettings) {
      const defaultMode = getDefaultDeliveryMethod();
      const currentMode = form.getValues("deliveryMethod");
      
      const availableMethods = {
        pickup: deliverySettings.pickup_enabled,
        delivery: deliverySettings.delivery_enabled,
        dine_in: deliverySettings.dine_in_enabled,
      };
      
      if (!availableMethods[currentMode]) {
        form.setValue("deliveryMethod", defaultMode);
        logger.debug("Delivery method updated", { from: currentMode, to: defaultMode });
      }
    }
  }, [settingsLoading, deliverySettings, form, getDefaultDeliveryMethod]);

  // Forcer "Sur place" quand l'utilisateur arrive avec un ID de table
  useEffect(() => {
    if (tableContext.isTableOrder && deliverySettings?.dine_in_enabled) {
      const currentMode = form.getValues("deliveryMethod");
      if (currentMode !== 'dine_in') {
        form.setValue("deliveryMethod", 'dine_in');
        logger.info("Delivery method auto-set to dine_in for table order", {
          tableId: tableContext.tableId,
          tableNumber: tableContext.tableNumber,
          previousMode: currentMode
        });
      }
    }
  }, [tableContext.isTableOrder, tableContext.tableId, tableContext.tableNumber, deliverySettings?.dine_in_enabled, form]);

  const availableMethods = useMemo(() => ({
    pickup: deliverySettings?.pickup_enabled ?? true,
    delivery: deliverySettings?.delivery_enabled ?? true,
    dine_in: deliverySettings?.dine_in_enabled ?? false,
  }), [deliverySettings]);

  const isLoading = clientLoading || tenantLoading || settingsLoading;

  return (
    <Form {...form}>
      {children({
        form,
        tableContext,
        deliverySettings: deliverySettingsData,
        clientId,
        clientError,
        retryClient,
        isLoading,
        availableMethods,
        getDefaultDeliveryMethod,
      })}
    </Form>
  );
};

export default OrderFormProvider;
