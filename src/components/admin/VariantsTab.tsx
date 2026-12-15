import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Package, Pencil, Plus, Trash2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Variant } from "@/types/variant";
import VariantForm, { VariantFormValues } from "./VariantForm";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent } from "../ui/card";
import AdminPageHeader from "./AdminPageHeader";
import AdminSearchInput from "./AdminSearchInput";

interface VariantsTabProps {
  variants: Variant[];
  onAddVariant: (values: VariantFormValues) => Promise<boolean>;
  onUpdateVariant: (variant: Variant) => Promise<boolean>;
  onDeleteVariant: (variantId: string) => Promise<boolean>;
}

const VariantsTab: React.FC<VariantsTabProps> = ({
  variants,
  onAddVariant,
  onUpdateVariant,
  onDeleteVariant,
}) => {
  const variantList = Array.isArray(variants) ? variants : [];
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editingVariant, setEditingVariant] = useState<Variant | null>(null);
  const [variantToDelete, setVariantToDelete] = useState<Variant | null>(null);
  const [isDeleteAlertOpen, setIsDeleteAlertOpen] = useState(false);
  const [isSavingVariant, setIsSavingVariant] = useState(false);
  const [isDeletingVariant, setIsDeletingVariant] = useState(false);

  // Filtres
  const [nameFilter, setNameFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");

  const handleAddVariant = async (values: VariantFormValues) => {
    setIsSavingVariant(true);
    let wasCreated = false;
    try {
      wasCreated = await onAddVariant(values);
    } finally {
      setIsSavingVariant(false);
    }

    if (wasCreated) setIsAddDialogOpen(false);
    return wasCreated;
  };

  const handleUpdateVariant = async (values: VariantFormValues) => {
    if (!editingVariant) return false;

    setIsSavingVariant(true);
    let wasUpdated = false;
    try {
      wasUpdated = await onUpdateVariant({
        ...editingVariant,
        ...values,
      });
    } finally {
      setIsSavingVariant(false);
    }

    if (wasUpdated) {
      setIsEditDialogOpen(false);
      setEditingVariant(null);
    }

    return wasUpdated;
  };

  const openEditDialog = (variant: Variant) => {
    setEditingVariant(variant);
    setIsEditDialogOpen(true);
  };

  const openDeleteDialog = (variant: Variant) => {
    setVariantToDelete(variant);
    setIsDeleteAlertOpen(true);
  };

  const handleDelete = async () => {
    if (variantToDelete) {
      setIsDeletingVariant(true);
      let wasDeleted = false;
      try {
        wasDeleted = await onDeleteVariant(variantToDelete.id);
      } finally {
        setIsDeletingVariant(false);
      }

      if (wasDeleted) {
        setIsDeleteAlertOpen(false);
        setVariantToDelete(null);
      }
    }
  };

  // Filtrage des variants selon nom et catégorie
  const filteredVariants = variantList.filter((variant) => {
    const matchesName = variant.name
      .toLowerCase()
      .includes(nameFilter.toLowerCase());
    const matchesCategory =
      categoryFilter === "" || variant.category === categoryFilter;
    return matchesName && matchesCategory;
  });

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Variants"
        description="Gérez les options et suppléments proposés avec vos plats."
        icon={Package}
        action={
        <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4" />
              Ajouter un variant
            </Button>
          </DialogTrigger>
          <DialogContent className="max-sm:max-w-[calc(100vw-1rem)] max-sm:max-h-[calc(100dvh-1rem)] max-sm:overflow-y-auto gap-0 border-[#E8E6E0] bg-[#FFFEFC] p-0 shadow-[0_20px_48px_rgba(41,37,32,0.14)] sm:max-w-[450px]">
            <DialogHeader className="border-b border-[#E8E6E0] px-6 py-5 pr-12">
              <DialogTitle className="font-heading text-xl font-medium text-slate-950">Ajouter un variant</DialogTitle>
              <DialogDescription>Ajoutez une option, un supplément ou un accompagnement à vos plats.</DialogDescription>
            </DialogHeader>
            <div className="px-6 py-6">
              <VariantForm onSubmit={handleAddVariant} isSubmitting={isSavingVariant} />
            </div>
          </DialogContent>
        </Dialog>
        }
        toolbar={
          <>
            <AdminSearchInput
              value={nameFilter}
              onValueChange={setNameFilter}
              placeholder="Rechercher un variant..."
            />
            <select
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
              className="h-10 w-full rounded-md border border-input bg-white px-3 text-sm sm:w-56"
            >
              <option value="">Toutes les catégories</option>
              {[...new Set(variantList.map((variant) => variant.category))].map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </>
        }
      />

      <section aria-labelledby="variants-list-title">
      <Card>
      <CardContent className="p-0">
        <div className="flex min-h-12 items-center justify-between gap-4 border-b border-[#E8E6E0] bg-[#FCFCFA] px-4 sm:px-5">
          <h2 id="variants-list-title" className="text-sm font-medium text-slate-900">Options configurées</h2>
          <span className="shrink-0 text-xs tabular-nums text-slate-500">{filteredVariants.length} option{filteredVariants.length > 1 ? "s" : ""}</span>
        </div>
        {filteredVariants.length === 0 ? (
          <p className="py-12 text-center text-sm text-slate-500">
            Aucun variant ne correspond aux filtres sélectionnés
          </p>
        ) : (
          <div className="overflow-x-auto">
            <Table className="admin-mobile-records admin-catalog-records" aria-label="Liste des variants">
              <TableHeader className="bg-[#F7F7F5]">
                <TableRow>
                  <TableHead>Nom</TableHead>
                  <TableHead>Catégorie</TableHead>
                  <TableHead>Prix</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredVariants.map((variant) => (
                  <TableRow key={variant.id} className="transition-colors hover:bg-[#FCFCFA]">
                    <TableCell data-label="Nom" className="font-medium text-slate-900">{variant.name}</TableCell>
                    <TableCell data-label="Catégorie">
                      <span className="text-slate-700">{variant.category}</span>
                    </TableCell>
                    <TableCell data-label="Prix">
                      {variant.price > 0 ? `+${variant.price} FCFA` : "Gratuit"}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-2" role="group" aria-label={`Actions pour le variant ${variant.name}`}>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-9 w-9 p-0"
                        onClick={() => openEditDialog(variant)}
                        aria-label={`Modifier le variant ${variant.name}`}
                      >
                        <Pencil className="h-4 w-4" />
                       
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-9 w-9 p-0 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                        onClick={() => openDeleteDialog(variant)}
                        aria-label={`Supprimer le variant ${variant.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                        
                      </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
      </Card>
      </section>

      {/* Dialog de modification */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="max-sm:max-w-[calc(100vw-1rem)] max-sm:max-h-[calc(100dvh-1rem)] max-sm:overflow-y-auto gap-0 border-[#E8E6E0] bg-[#FFFEFC] p-0 shadow-[0_20px_48px_rgba(41,37,32,0.14)] sm:max-w-[450px]">
          <DialogHeader className="border-b border-[#E8E6E0] px-6 py-5 pr-12">
            <DialogTitle className="font-heading text-xl font-medium text-slate-950">Modifier le variant</DialogTitle>
            <DialogDescription>Actualisez son nom, sa catégorie ou le montant du supplément.</DialogDescription>
          </DialogHeader>
          <div className="px-6 py-6">
            {editingVariant && (
              <VariantForm onSubmit={handleUpdateVariant} initialData={editingVariant} isSubmitting={isSavingVariant} />
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Alert dialog de suppression */}
      <AlertDialog open={isDeleteAlertOpen} onOpenChange={setIsDeleteAlertOpen}>
        <AlertDialogContent className="border-[#E8E6E0] bg-[#FFFEFC] shadow-[0_20px_48px_rgba(41,37,32,0.14)]">
          <AlertDialogHeader>
            <AlertDialogTitle>Êtes-vous sûr ?</AlertDialogTitle>
            <AlertDialogDescription>
              Cette action supprimera définitivement le variant "{variantToDelete?.name}".
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                void handleDelete();
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90 active:bg-destructive/80"
              disabled={isDeletingVariant}
            >
              {isDeletingVariant ? "Suppression..." : "Supprimer"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default VariantsTab;
