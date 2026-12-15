
import { VariantFormValues } from "@/components/admin/VariantForm";
import VariantsTab from "@/components/admin/VariantsTab";
import VariantsLoadingSkeleton from "@/components/admin/VariantsLoadingSkeleton";
import { useCRUDOperations } from "@/hooks/useCRUDOperations";
import * as variantService from '@/services/variantService';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from "@/lib/queryKeys";
import { useAuth } from "@/contexts/AuthContext";

const VariantsPage = () => {
    const { isAdmin } = useAuth();
    const queryClient = useQueryClient();
    
    const { data: variants, isLoading } = useQuery({
        queryKey: queryKeys.admin.variants,
        queryFn: () => variantService.getVariants(),
        enabled: isAdmin,
    });

    const refresh = async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.admin.variants }),
        queryClient.invalidateQueries({ queryKey: queryKeys.client.categoriesAndMenu }),
      ]);
    };

    const { handleCreate, handleUpdate, handleDelete } = useCRUDOperations({
        create: (values: VariantFormValues) => variantService.createVariant({
            name: values.name,
            price: values.price,
            category: values.category,
        }),
        update: variantService.updateVariant,
        delete: variantService.deleteVariant,
        onSuccess: refresh
    });

    return isLoading || !variants ? (
        <VariantsLoadingSkeleton count={6} />
    ) : (
        <VariantsTab
            variants={variants}
            onAddVariant={(values) => handleCreate(values, "Variant ajouté avec succès")}
            onUpdateVariant={(values) => handleUpdate(values, "Variant mis à jour avec succès")}
            onDeleteVariant={(id) => handleDelete(id, "Variant supprimé avec succès")}
        />
    );
};

export default VariantsPage;
