
import { toast } from "sonner";
import { logger } from "@/utils/logger";

interface CRUDOperations<T, CreateData, UpdateData> {
  create: (data: CreateData) => Promise<T>;
  update: (data: UpdateData) => Promise<T>;
  delete: (id: string) => Promise<void>;
  onSuccess?: () => void | Promise<void>;
}

export function useCRUDOperations<T, CreateData, UpdateData>({
  create,
  update,
  delete: deleteItem,
  onSuccess
}: CRUDOperations<T, CreateData, UpdateData>) {

  const refreshAfterSuccess = () => {
    Promise.resolve(onSuccess?.()).catch((error) => {
      logger.error("Error refreshing data after a successful operation", { error });
    });
  };

  const handleCreate = async (data: CreateData, successMessage: string) => {
    try {
      await create(data);
      toast.success(successMessage);
      refreshAfterSuccess();
      return true;
    } catch (error) {
      logger.error("Error creating item", { error });
      toast.error("Erreur lors de la création");
      return false;
    }
  };

  const handleUpdate = async (data: UpdateData, successMessage: string) => {
    try {
      await update(data);
      toast.success(successMessage);
      refreshAfterSuccess();
      return true;
    } catch (error) {
      logger.error("Error updating item", { error });
      toast.error("Erreur lors de la mise à jour");
      return false;
    }
  };

  const handleDelete = async (id: string, successMessage: string) => {
    try {
      await deleteItem(id);
      toast.success(successMessage);
      refreshAfterSuccess();
      return true;
    } catch (error) {
      logger.error("Error deleting item", { error, itemId: id });
      toast.error("Erreur lors de la suppression");
      return false;
    }
  };

  return {
    handleCreate,
    handleUpdate,
    handleDelete
  };
}
