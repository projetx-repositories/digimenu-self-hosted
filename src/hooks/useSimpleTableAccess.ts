
import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/components/ui/sonner";
import { logger } from "@/utils/logger";
import { useTenant } from "@/contexts/TenantContext";

interface SimpleTable {
  id: string;
  number: string;
  name?: string;
  is_active: boolean;
}

interface TableAccessResult {
  isValid: boolean;
  table?: SimpleTable;
  error?: string;
}

export const useSimpleTableAccess = () => {
  const [searchParams] = useSearchParams();
  const { restaurant, isLoading: isTenantLoading } = useTenant();
  const restaurantId = restaurant?.id;
  const [isLoading, setIsLoading] = useState(false);
  const [accessResult, setAccessResult] = useState<TableAccessResult | null>(null);
  const [validatedTableId, setValidatedTableId] = useState<string | null>(null);

  // const params = new URLSearchParams(window.location.search);
  // const tableId = params.get("table");
  
  const tableId = String(searchParams.get("table") ?? "");
  const isTableOrder = !!tableId;

  logger.debug("Simple table access hook initialized", {
    tableId,
    isTableOrder,
    currentUrl: window.location.href,
  });

  useEffect(() => {
    let isMounted = true;

    const validateTableAccess = async () => {
      if (!tableId || !restaurantId) {
        logger.debug("Table ID or restaurant not ready, skipping validation");
        if (isMounted) {
          setAccessResult(null);
          setIsLoading(Boolean(tableId && isTenantLoading));
          setValidatedTableId(!tableId || isTenantLoading ? null : tableId);
        }
        return;
      }

      logger.debug("Starting table validation", { tableId });
      if (isMounted) {
        setIsLoading(true);
        setAccessResult(null);
        setValidatedTableId(null);
      }
      
      try {
        logger.debug("Querying Supabase for table validation", { tableId });
        
        const { data: table, error } = await supabase
          .from('tables')
          .select('id, number, name, is_active')
          .eq('id', tableId)
          .eq('restaurant_id', restaurantId)
          .maybeSingle();

        logger.debug("Table validation response received", {
          table,
          error,
          tableId,
          queryType: 'maybeSingle',
        });

        if (!isMounted) {
          logger.debug("Table validation aborted because component unmounted", { tableId });
          return;
        }

        if (error) {
          logger.error("Supabase error during table validation", { error, tableId });
          setAccessResult({
            isValid: false,
            error: `Erreur de base de données: ${error.message}`
          });
          toast.error("Erreur technique", {
            description: "Impossible de vérifier la table",
            duration: 3000,
          });
          return;
        }

        if (!table) {
          logger.warn("Table not found", { tableId });
          setAccessResult({
            isValid: false,
            error: `Table avec l'ID ${tableId} non trouvée`
          });
          toast.error("Table introuvable", {
            description: "Cette table n'existe pas dans le système",
            duration: 4000,
          });
          return;
        }

        if (!table.is_active) {
          logger.warn("Inactive table access blocked", {
            tableId: table.id,
            tableNumber: table.number,
            isActive: table.is_active,
          });
          setAccessResult({
            isValid: false,
            table,
            error: `Table ${table.number} temporairement indisponible`
          });
          toast.error("Table indisponible", {
            description: `La table ${table.number} est fermée`,
            duration: 3000,
          });
          return;
        }

        logger.info("Table access granted", {
          tableId: table.id,
          tableNumber: table.number,
          isActive: table.is_active,
        });
        
        setAccessResult({
          isValid: true,
          table
        });
        
        toast.success(`Bienvenue à la table ${table.number}`, {
          description: "Vous pouvez maintenant commander",
          duration: 2000,
        });

      } catch (error) {
        if (!isMounted) return;
        
        logger.error("Unexpected error during table validation", { error, tableId });
        setAccessResult({
          isValid: false,
          error: `Erreur de validation: ${error instanceof Error ? error.message : 'Erreur inconnue'}`
        });
        
        toast.error("Erreur technique", {
          description: "Impossible de vérifier l'accès à la table",
          duration: 4000,
        });
      } finally {
        if (isMounted) {
          logger.debug("Table validation completed", { tableId });
          setIsLoading(false);
          setValidatedTableId(tableId);
        }
      }
    };

    validateTableAccess();

    return () => {
      isMounted = false;
    };
  }, [tableId, restaurantId, isTenantLoading]);

  logger.debug("Simple table access hook returning state", {
    tableId,
    isTableOrder,
    isLoading,
    accessResult: accessResult ? {
      isValid: accessResult.isValid,
      tableNumber: accessResult.table?.number,
      error: accessResult.error
    } : null,
  });

  return {
    tableId,
    isTableOrder,
    isLoading,
    accessResult,
    validatedTableId,
  };
};
