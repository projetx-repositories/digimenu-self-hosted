
import { useSimpleTableAccess } from '@/hooks/useSimpleTableAccess';

export interface TableContext {
  isTableOrder: boolean;
  isLoading: boolean;
  validatedTableId: string | null;
  tableNumber: string | null;
  tableName: string | null;
  tableId: string | null;
}

export function useTableContext(): TableContext {
  const { accessResult, isLoading, tableId, validatedTableId } = useSimpleTableAccess();
  const table = accessResult?.isValid ? accessResult.table : null;

  return {
    isTableOrder: Boolean(table),
    isLoading,
    validatedTableId,
    tableNumber: table?.number ?? null,
    tableName: table?.name || null,
    tableId: table?.id ?? null,
  };
}
