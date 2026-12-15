// MenuTab.tsx
import React, { useCallback, useMemo, useState } from "react";
import { MenuItem } from "../menu/MenuItemCard";
import { Category } from "../menu/CategoryTabs";
import MenuItemVariantsManager from "./MenuItemVariantsManager";
import { Trash2, Star, StarOff, Pencil, Plus, UtensilsCrossed } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { Switch } from "@/components/ui/switch";
import "./menu-inventory.css";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../data-table";
import { useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryKeys";
import AdminPageHeader from "./AdminPageHeader";
import AdminSearchInput from "./AdminSearchInput";

interface MenuTabProps {
  menuItems: MenuItem[];
  categories: Category[];
  onAvailabilityChange: (itemId: string, available: boolean) => Promise<void>;
  onDeleteMenuItem: (itemId: string) => void;
  onToggleSignature: (itemId: string, isSignature: boolean) => void;
}

const MenuTab: React.FC<MenuTabProps> = ({
  menuItems,
  categories,
  onAvailabilityChange,
  onDeleteMenuItem,
  onToggleSignature,
}) => {
  const queryClient = useQueryClient();
  const safeMenuItems = useMemo(() => (Array.isArray(menuItems) ? menuItems : []), [menuItems]);
  const safeCategories = useMemo(() => (Array.isArray(categories) ? categories : []), [categories]);
  const [pending, setPending] = useState<Set<string>>(() => new Set());
  const [availabilityFilter, setAvailabilityFilter] = useState("all");
  async function changeAvailability(id: string, value: boolean) {
    setPending(ids => new Set(ids).add(id));
    try {
      await onAvailabilityChange(id, value);
    } finally {
      setPending(ids => { const next = new Set(ids); next.delete(id); return next; });
    }
  }
  const [itemToDelete, setItemToDelete] = useState<MenuItem | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [nameFilter, setNameFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");

  const categoryMap = useMemo(() => {
    const map = new Map<string, string>();
    safeCategories.forEach((cat) => map.set(cat.id, cat.name));
    return map;
  }, [safeCategories]);

  const filteredItems = useMemo(() => {
  return safeMenuItems.filter((item) => {
    const matchesName = item.name.toLowerCase().includes(nameFilter.toLowerCase());
    const matchesCategory =
      categoryFilter === "" || item.categoryId === categoryFilter;

    const matchesAvailability = availabilityFilter === "all" || (item.is_available !== false) === (availabilityFilter === "available");
    return matchesName && matchesCategory && matchesAvailability;
  });
}, [safeMenuItems, nameFilter, categoryFilter, availabilityFilter]);

  const handleVariantsUpdated = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.menu }),
      queryClient.invalidateQueries({ queryKey: queryKeys.client.categoriesAndMenu }),
    ]);
  }, [queryClient]);


  const columns: ColumnDef<MenuItem>[] = [
    {
      accessorKey: "name",
      header: "Plat",
      cell: ({ row }) => (
        <div className="flex items-center gap-3">
          {row.original.image ? <img src={row.original.image} alt="" loading="lazy" className="h-12 w-12 shrink-0 rounded-lg object-cover"/> :
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-lg bg-stone-100 text-stone-500"><UtensilsCrossed size={18} aria-hidden="true"/></span>}
          <div className="min-w-0">
            <Link to={`/admin/menu/edit/${row.original.id}`} className="break-words font-medium text-slate-900 hover:underline">{row.original.name}</Link>
            <p className="text-xs text-slate-500">{categoryMap.get(row.original.categoryId) ?? "Sans catégorie"}</p>
          </div>
        </div>
      ),
    },
    {
      accessorKey: "price",
      header: "Prix",
      cell: ({ row }) => <span className="whitespace-nowrap tabular-nums">{row.original.price.toLocaleString("fr-FR")} FCFA</span>,
    },
    {
      id: "availability",
      header: "Disponibilité",
      cell: ({ row: { original: item } }) => (
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm">
          <Switch checked={item.is_available !== false} disabled={pending.has(item.id)}
            aria-label={`Disponibilité de ${item.name}`}
            onCheckedChange={value => void changeAvailability(item.id, value)} />
          {item.is_available === false ? "Indisponible" : "Disponible"}
        </label>
      ),
    },
    {
      id: "signature",
      header: "Signature",
      cell: ({ row }) => {
        const isSig = Boolean(row.original.is_signature);
        return (
          <Button
            variant="ghost"
            size="sm"
            className="h-9 w-9 p-0"
            aria-pressed={isSig}
            aria-label={isSig ? `Retirer ${row.original.name} des plats signatures` : `Définir ${row.original.name} comme plat signature`}
            onClick={() =>
              onToggleSignature(row.original.id, !isSig)
            }
          >
            {isSig ? (
              <Star className="h-4 w-4 fill-amber-200 text-amber-700" />
            ) : (
              <StarOff className="h-4 w-4 text-gray-400 hover:text-yellow-400" />
            )}
          </Button>
        );
      },
    },
    {
      id: "actions",
      header: "Actions",
      cell: ({ row }) => (
        <div className="inline-flex items-center gap-2" role="group" aria-label={`Actions pour ${row.original.name}`}>
          <MenuItemVariantsManager
            menuItemId={row.original.id}
            menuItemName={row.original.name}
            onVariantsUpdated={handleVariantsUpdated}
          />
          <Button
            size="sm"
            variant="outline"
            className="h-9 w-9 p-0"
            asChild
          >
            <Link to={`/admin/menu/edit/${row.original.id}`} aria-label={`Modifier ${row.original.name}`}>
              <Pencil className="w-4 h-4" />
            </Link>
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-9 w-9 p-0 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
            aria-label={`Supprimer ${row.original.name}`}
            onClick={() => {
              setItemToDelete(row.original);
              setIsDeleteDialogOpen(true);
            }}
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      ),
    },
  ];

  const handleDelete = () => {
    if (itemToDelete) {
      onDeleteMenuItem(itemToDelete.id);
      setItemToDelete(null);
      setIsDeleteDialogOpen(false);
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Menu"
        description="Ajustez les plats disponibles pour le service."
        icon={UtensilsCrossed}
        action={
          <Button asChild>
            <Link to="/admin/menu/add">
              <Plus className="h-4 w-4" />
              Ajouter un plat
            </Link>
          </Button>
        }
        toolbar={
          <>
            <AdminSearchInput
              value={nameFilter}
              onValueChange={setNameFilter}
              placeholder="Rechercher un plat..."
            />
          <select
            aria-label="Filtrer par catégorie"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-10 w-full rounded-md border border-input bg-white px-3 text-sm sm:w-56"
          >
            <option value="">Toutes les catégories</option>
            {safeCategories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
          <select aria-label="Filtrer par disponibilité" value={availabilityFilter} onChange={event => setAvailabilityFilter(event.target.value)}
            className="h-10 w-full rounded-md border border-input bg-white px-3 text-sm sm:w-auto">
            <option value="all">Toutes les disponibilités</option>
            <option value="available">Disponibles</option>
            <option value="unavailable">Indisponibles</option>
          </select>
          </>
        }
      />

      <section aria-labelledby="menu-list-title">
        <Card>
          <CardContent className="p-0">
            <div className="flex min-h-12 items-center justify-between gap-4 border-b border-[#E8E6E0] bg-[#FCFCFA] px-4 sm:px-5">
              <h2 id="menu-list-title" className="text-sm font-medium text-slate-900">Plats du menu</h2>
              <span className="shrink-0 text-xs tabular-nums text-slate-500">{filteredItems.length} plat{filteredItems.length > 1 ? "s" : ""}</span>
            </div>
            <DataTable columns={columns} data={filteredItems} ariaLabel="Liste des plats" tableClassName="admin-menu-records" />
          </CardContent>
        </Card>
      </section>

      {/* Confirmation suppression */}
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmer la suppression</AlertDialogTitle>
            <AlertDialogDescription>
              Êtes-vous sûr de vouloir supprimer <b>{itemToDelete?.name}</b> ?
              Il sera désactivé s'il est lié à des commandes existantes.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90 active:bg-destructive/80"
            >
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default MenuTab;
