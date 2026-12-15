"use client";

import React, { useState } from "react";
import { Category } from "../menu/CategoryTabs";
import { MenuItem } from "../menu/MenuItemCard";
import CategoryForm, { CategoryFormValues } from "./CategoryForm";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../ui/table";
import { FolderTree, Pencil, Plus, Trash2 } from "lucide-react";
import AdminPageHeader from "./AdminPageHeader";
import AdminSearchInput from "./AdminSearchInput";

interface CategoriesTabProps {
  categories: Category[];
  menuItems: MenuItem[];
  onAddCategory: (values: CategoryFormValues) => Promise<boolean>;
  onUpdateCategory: (values: CategoryFormValues) => Promise<boolean>;
  onDeleteCategory: (categoryId: string) => void;
}

const CategoriesTab: React.FC<CategoriesTabProps> = ({
  categories,
  menuItems,
  onAddCategory,
  onUpdateCategory,
  onDeleteCategory,
}) => {
  const categoryList = Array.isArray(categories) ? categories : [];
  const menuItemList = Array.isArray(menuItems) ? menuItems : [];
  const [isAddCategoryDialogOpen, setIsAddCategoryDialogOpen] = useState(false);
  const [isEditCategoryDialogOpen, setIsEditCategoryDialogOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [isSavingCategory, setIsSavingCategory] = useState(false);

  const openEditCategoryDialog = (category: Category) => {
    setEditingCategory(category);
    setIsEditCategoryDialogOpen(true);
  };

  const handleAddCategory = async (values: CategoryFormValues) => {
    setIsSavingCategory(true);
    let wasCreated = false;
    try {
      wasCreated = await onAddCategory(values);
    } finally {
      setIsSavingCategory(false);
    }

    if (wasCreated) {
      setIsAddCategoryDialogOpen(false);
    }
    return wasCreated;
  };

  const handleUpdateCategory = async (values: CategoryFormValues) => {
    setIsSavingCategory(true);
    let wasUpdated = false;
    try {
      wasUpdated = await onUpdateCategory(values);
    } finally {
      setIsSavingCategory(false);
    }

    if (wasUpdated) {
      setIsEditCategoryDialogOpen(false);
      setEditingCategory(null);
    }
    return wasUpdated;
  };

  const handleEditDialogOpenChange = (open: boolean) => {
    setIsEditCategoryDialogOpen(open);
    if (!open) setEditingCategory(null);
  };

  const countItemsInCategory = (categoryId: string) =>
    menuItemList.filter((item) => item.categoryId === categoryId).length;

  const filteredCategories = categoryList
    .filter((category) =>
      category.name.toLowerCase().includes(searchTerm.toLowerCase())
    )
    .sort((a, b) => a.order - b.order);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Catégories"
        description="Organisez les plats de votre menu par catégories."
        icon={FolderTree}
        action={
          <Dialog open={isAddCategoryDialogOpen} onOpenChange={setIsAddCategoryDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4" />
                Ajouter une catégorie
              </Button>
            </DialogTrigger>
            <DialogContent className="max-sm:max-w-[calc(100vw-1rem)] max-sm:max-h-[calc(100dvh-1rem)] max-sm:overflow-y-auto gap-0 border-[#E8E6E0] bg-[#FFFEFC] p-0 shadow-[0_20px_48px_rgba(41,37,32,0.14)] sm:max-w-[450px]">
              <DialogHeader className="border-b border-[#E8E6E0] px-6 py-5 pr-12">
                <DialogTitle className="font-heading text-xl font-medium text-slate-950">Ajouter une catégorie</DialogTitle>
                <DialogDescription>Créez un repère clair pour organiser la carte de votre restaurant.</DialogDescription>
              </DialogHeader>
              <div className="px-6 py-6">
                <CategoryForm onSubmit={handleAddCategory} isSubmitting={isSavingCategory} />
              </div>
            </DialogContent>
          </Dialog>
        }
        toolbar={
          <AdminSearchInput
            value={searchTerm}
            onValueChange={setSearchTerm}
            placeholder="Rechercher une catégorie..."
          />
        }
      />

      <section aria-labelledby="categories-list-title">
      <Card>
      <CardContent className="p-0">
        <div className="flex min-h-12 items-center justify-between gap-4 border-b border-[#E8E6E0] bg-[#FCFCFA] px-4 sm:px-5">
          <h2 id="categories-list-title" className="text-sm font-medium text-slate-900">Catégories configurées</h2>
          <span className="shrink-0 text-xs tabular-nums text-slate-500">{filteredCategories.length} catégorie{filteredCategories.length > 1 ? "s" : ""}</span>
        </div>
        {filteredCategories.length === 0 ? (
          <p className="py-12 text-center text-sm text-slate-500">Aucune catégorie trouvée</p>
        ) : (
          <div className="overflow-hidden">
            <Table className="admin-mobile-records admin-catalog-records" aria-label="Liste des catégories">
            <TableHeader className="bg-[#F7F7F5]">
              <TableRow>
                <TableHead>Nom</TableHead>
                <TableHead>Plats</TableHead>
                <TableHead>Ordre</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredCategories.map((category) => {
                const itemCount = countItemsInCategory(category.id);
                return (
                  <TableRow key={category.id} className="transition-colors hover:bg-[#FCFCFA]">
                    <TableCell data-label="Nom" className="font-medium text-slate-900">{category.name}</TableCell>
                    <TableCell data-label="Plats">{itemCount}</TableCell>
                    <TableCell data-label="Ordre">{category.order}</TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-2" role="group" aria-label={`Actions pour la catégorie ${category.name}`}>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-9 w-9 p-0"
                        onClick={() => openEditCategoryDialog(category)}
                        aria-label={`Modifier la catégorie ${category.name}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-9 w-9 p-0 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                            disabled={itemCount > 0}
                            aria-label={`Supprimer la catégorie ${category.name}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Êtes-vous sûr ?</AlertDialogTitle>
                            <AlertDialogDescription>
                              Cette action supprimera définitivement la catégorie{" "}
                              {category.name}.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Annuler</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => onDeleteCategory(category.id)}
                              className="bg-destructive text-destructive-foreground hover:bg-destructive/90 active:bg-destructive/80"
                            >
                              Supprimer
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          </div>
        )}
      </CardContent>
      </Card>
      </section>

      {/* Dialog pour modifier une catégorie */}
      <Dialog open={isEditCategoryDialogOpen} onOpenChange={handleEditDialogOpenChange}>
        <DialogContent className="max-sm:max-w-[calc(100vw-1rem)] max-sm:max-h-[calc(100dvh-1rem)] max-sm:overflow-y-auto gap-0 border-[#E8E6E0] bg-[#FFFEFC] p-0 shadow-[0_20px_48px_rgba(41,37,32,0.14)] sm:max-w-[450px]">
          <DialogHeader className="border-b border-[#E8E6E0] px-6 py-5 pr-12">
            <DialogTitle className="font-heading text-xl font-medium text-slate-950">Modifier la catégorie</DialogTitle>
            <DialogDescription>Modifiez son libellé et son ordre d’apparition dans votre carte.</DialogDescription>
          </DialogHeader>
          <div className="px-6 py-6">
            {editingCategory && (
              <CategoryForm
                onSubmit={handleUpdateCategory}
                initialData={editingCategory}
                isSubmitting={isSavingCategory}
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default CategoriesTab;
