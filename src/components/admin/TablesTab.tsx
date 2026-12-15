import React, { useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QRCodeSVG } from "qrcode.react";
import { buildPublicRestaurantUrl } from "@/config/hostRouting";
import { createQrImageDataUrl } from "@/utils/qrImage";
import {
  Card,
  CardContent,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Table as UITable,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/sonner";
import { Table } from "@/types/table";
import * as tableService from "@/services/tableService";
import { useMutation } from "@tanstack/react-query";
import { logger } from "@/utils/logger";
import {
  Pencil,
  Plus,
  QrCode,
  RefreshCcw,
  Table2,
  Trash2,
} from "lucide-react";
import AdminPageHeader from "./AdminPageHeader";
import AdminSearchInput from "./AdminSearchInput";

interface TablesTabProps {
  tables: Table[];
  restaurantSlug: string;
  restaurantCustomDomain?: string | null;
  onRefreshTables: () => void;
  sessionsPanel?: React.ReactNode;
}

const TablesTab: React.FC<TablesTabProps> = ({
  tables,
  restaurantSlug,
  restaurantCustomDomain,
  onRefreshTables,
  sessionsPanel,
}) => {
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [selectedTable, setSelectedTable] = useState<Table | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [tableData, setTableData] = useState({
    number: "",
    name: "",
  });

  const createTableMutation = useMutation({
    mutationFn: tableService.createTable,
    onSuccess: () => {
      setIsCreateDialogOpen(false);
      onRefreshTables();
      toast.success("Table créée avec succès!");
      resetForm();
    },
    onError: (error: Error) => {
      toast.error(`Erreur lors de la création de la table: ${error.message}`);
    },
  });

  const updateTableMutation = useMutation({
    mutationFn: ({ tableId, updates }: { tableId: string; updates: Partial<Table> }) => 
      tableService.updateTable(tableId, updates),
    onSuccess: () => {
      setIsEditDialogOpen(false);
      onRefreshTables();
      toast.success("Table mise à jour avec succès!");
      resetForm();
    },
    onError: (error: Error) => {
      toast.error(`Erreur lors de la mise à jour de la table: ${error.message}`);
    },
  });

  const deleteTableMutation = useMutation({
    mutationFn: tableService.deleteTable,
    onSuccess: () => {
      onRefreshTables();
      toast.success("Table supprimée avec succès!");
    },
    onError: (error: Error) => {
      toast.error(`Erreur lors de la suppression de la table: ${error.message}`);
    },
  });

  const resetForm = () => {
    setTableData({
      number: "",
      name: "",
    });
    setSelectedTable(null);
  };

  const handleOpenCreateDialog = () => {
    resetForm();
    setIsCreateDialogOpen(true);
  };

  const handleEditClickOpen = (table: Table) => {
    setSelectedTable(table);
    setTableData({
      number: table.number,
      name: table.name || "",
    });
    setIsEditDialogOpen(true);
  };

  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = event.target;
    setTableData(prevData => ({
      ...prevData,
      [name]: value,
    }));
  };

  const handleCreateSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    createTableMutation.mutate(tableData);
  };

  const handleEditSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedTable) return;

    updateTableMutation.mutate({
      tableId: selectedTable.id,
      updates: tableData,
    });
  };

  const handleDeleteTable = (tableId: string) => {
    deleteTableMutation.mutate(tableId);
  };

  const handleToggleActive = (table: Table) => {
    updateTableMutation.mutate({
      tableId: table.id,
      updates: { is_active: !table.is_active }
    });
  };

  const downloadQRCode = async (table: Table) => {
    try {
      if (!restaurantSlug) {
        toast.error("Le slug du restaurant est indisponible. Actualisez la page puis réessayez.");
        return;
      }

      // Build canonical public URL (uses custom_domain or SaaS subdomain if configured)
      const orderUrl = buildPublicRestaurantUrl(
        { slug: restaurantSlug, custom_domain: restaurantCustomDomain },
        `/commander?table=${table.id}`,
      );
      const baseUrl = window.location.origin;
      
      logger.debug("QR generation started", {
        tableId: table.id,
        tableNumber: table.number,
        tableName: table.name,
        baseUrl,
        fullUrl: orderUrl
      });
      
      // Generate QR SVG locally (zero external third-party leak, 100% offline/self-hosted compatible)
      const svgMarkup = renderToStaticMarkup(
        <QRCodeSVG
          value={orderUrl}
          size={400}
          level="M"
          marginSize={2}
          bgColor="#ffffff"
          fgColor="#000000"
        />
      );
      const qrDataUrl = createQrImageDataUrl(svgMarkup);

      logger.debug("Local QR SVG generated", {
        originalUrl: orderUrl,
      });

      // Create a canvas for the custom QR code
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');

      if (!ctx) {
        throw new Error('Canvas context not available');
      }

      canvas.width = 500;
      canvas.height = 650;

      // White background
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Load and draw the QR code image
      const qrImage = new Image();
      
      qrImage.onload = () => {
        logger.info("QR code image loaded successfully", {
          tableId: table.id,
          tableNumber: table.number,
        });
        
        // Draw QR code centered
        const qrSize = 400;
        const qrX = (canvas.width - qrSize) / 2;
        const qrY = 80;
        ctx.drawImage(qrImage, qrX, qrY, qrSize, qrSize);
        
        // Add title
        ctx.fillStyle = '#1f2937';
        ctx.font = 'bold 28px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(`Table ${table.number}`, canvas.width / 2, 40);
        
        // Add table name if available
        if (table.name) {
          ctx.font = '20px Arial';
          ctx.fillStyle = '#374151';
          ctx.fillText(table.name, canvas.width / 2, 520);
        }
        
        // Add instructions
        ctx.font = '16px Arial';
        ctx.fillStyle = '#6b7280';
        ctx.fillText('Scannez pour commander', canvas.width / 2, 560);
        
        // Add URL for manual access
        ctx.font = '12px Arial';
        ctx.fillStyle = '#9ca3af';
        const urlText = orderUrl.length > 45 ? orderUrl.substring(0, 42) + '...' : orderUrl;
        ctx.fillText(urlText, canvas.width / 2, 585);
        
        // Add branding
        ctx.font = '14px Arial';
        ctx.fillStyle = '#f59e0b';
        ctx.fillText('DigiMenu - Commande en ligne', canvas.width / 2, 620);
        
        // Download the image
        canvas.toBlob((blob) => {
          if (blob) {
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `qr-table-${table.number}-${table.id.slice(0, 8)}.png`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
            
            logger.info("QR code downloaded successfully", {
              tableId: table.id,
              tableNumber: table.number,
            });
            toast.success(`QR Code téléchargé pour la table ${table.number}`, {
              description: `URL: ${orderUrl}`,
              duration: 5000,
            });
          }
        }, 'image/png');
      };
      
      qrImage.onerror = (error) => {
        logger.error("Failed to render local QR code image", { error, tableId: table.id });
        toast.error("Erreur lors de la génération du QR code", {
          description: "Impossible de générer l'image QR localement",
          duration: 5000,
        });
      };

      qrImage.src = qrDataUrl;
      
    } catch (error) {
      logger.error("Error generating QR code", { error, tableId: table.id });
      toast.error('Erreur lors de la génération du QR code', {
        description: error instanceof Error ? error.message : 'Erreur inconnue',
        duration: 5000,
      });
    }
  };
  const isCreateLoading = createTableMutation.isPending;
  const isEditLoading = updateTableMutation.isPending;
  const isDeleteLoading = deleteTableMutation.isPending;
  const normalizedSearch = searchTerm.trim().toLowerCase();
  const filteredTables = tables.filter((table) =>
    !normalizedSearch ||
    table.number.toLowerCase().includes(normalizedSearch) ||
    table.name?.toLowerCase().includes(normalizedSearch),
  );

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Tables"
        description="Gérez les tables utilisées pour les commandes sur place et leurs QR codes."
        icon={Table2}
        action={
          <>
          <Button
            variant="outline"
            onClick={onRefreshTables}
            disabled={isCreateLoading || isEditLoading}
          >
            <RefreshCcw className="mr-2 h-4 w-4" />
            Actualiser
          </Button>
          <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
            <DialogTrigger asChild>
              <Button onClick={handleOpenCreateDialog}>
                <Plus className="mr-2 h-4 w-4" />
                Nouvelle table
              </Button>
            </DialogTrigger>
            <DialogContent className="max-sm:max-w-[calc(100vw-1rem)] max-sm:max-h-[calc(100dvh-1rem)] max-sm:overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Ajouter une table</DialogTitle>
                <DialogDescription>
                  Créez une nouvelle table pour permettre les commandes via QR code.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleCreateSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="number">Numéro de table</Label>
                  <Input
                    id="number"
                    name="number"
                    placeholder="Ex: 12"
                    value={tableData.number}
                    onChange={handleInputChange}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="name">Nom de la table (optionnel)</Label>
                  <Input
                    id="name"
                    name="name"
                    placeholder="Ex: Terrasse"
                    value={tableData.name}
                    onChange={handleInputChange}
                  />
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
                    Annuler
                  </Button>
                  <Button type="submit" disabled={isCreateLoading}>
                    {isCreateLoading ? "Création..." : "Créer la table"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
          </>
        }
        toolbar={
          <AdminSearchInput
            value={searchTerm}
            onValueChange={setSearchTerm}
            placeholder="Rechercher une table..."
          />
        }
      />

      {sessionsPanel}

      <Card aria-labelledby="tables-list-title">
      <CardContent className="p-0">
        <div className="flex min-h-12 items-center justify-between gap-4 border-b border-[#E8E6E0] bg-[#FCFCFA] px-4 sm:px-5">
          <h2 id="tables-list-title" className="text-sm font-medium text-slate-900">Tables configurées</h2>
          <span className="shrink-0 text-xs tabular-nums text-slate-500">{filteredTables.length} affichée{filteredTables.length > 1 ? "s" : ""}</span>
        </div>
        {filteredTables.length === 0 ? (
          <div className="px-4 py-12 text-center text-sm text-slate-500">
            <p className="font-medium text-slate-900">{tables.length === 0 ? "Aucune table configurée" : "Aucun résultat"}</p>
            <p className="mt-1">{tables.length === 0 ? "Créez une table pour recevoir les commandes sur place." : "Aucune table ne correspond à votre recherche."}</p>
          </div>
        ) : (
          <div className="overflow-hidden">
            <UITable className="admin-mobile-records admin-catalog-records" aria-label="Liste des tables">
              <TableHeader className="bg-[#F7F7F5]">
                <TableRow>
                  <TableHead>Numéro</TableHead>
                  <TableHead>Nom</TableHead>
                  <TableHead>Statut</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredTables.map((table) => (
                  <TableRow key={table.id} className="hover:bg-[#FCFCFA]">
                    <TableCell className="font-medium text-slate-900">Table {table.number}</TableCell>
                    <TableCell data-label="Nom">
                      {table.name ? (
                        <span className="text-sm text-muted-foreground">{table.name}</span>
                      ) : (
                        <span className="text-sm text-muted-foreground">Aucun nom</span>
                      )}
                    </TableCell>
                    <TableCell data-label="Statut">
                      <div className="flex items-center gap-3">
                        <Switch
                          checked={table.is_active}
                          onCheckedChange={() => handleToggleActive(table)}
                          disabled={isEditLoading}
                          aria-label={`Activer ou désactiver la table ${table.number}`}
                        />
                        <span className={`text-sm font-medium ${table.is_active ? "text-emerald-700" : "text-slate-500"}`}>
                          {table.is_active ? "Active" : "Inactive"}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-2" role="group" aria-label={`Actions pour la table ${table.number}`}>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-9 w-9 p-0"
                          onClick={() => downloadQRCode(table)}
                          title="Télécharger le QR code"
                          aria-label={`Télécharger le QR code de la table ${table.number}`}
                        >
                          <QrCode className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-9 w-9 p-0"
                          onClick={() => handleEditClickOpen(table)}
                          title="Modifier la table"
                          aria-label={`Modifier la table ${table.number}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <DeleteTableButton
                          onConfirm={() => handleDeleteTable(table.id)}
                          disabled={isDeleteLoading}
                          tableNumber={table.number}
                        />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </UITable>
          </div>
        )}
      </CardContent>
      </Card>

      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="max-sm:max-w-[calc(100vw-1rem)] max-sm:max-h-[calc(100dvh-1rem)] max-sm:overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Modifier la table</DialogTitle>
            <DialogDescription>
              Mettez à jour les informations de la table sélectionnée.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleEditSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit-number">Numéro de table</Label>
              <Input
                id="edit-number"
                name="number"
                value={tableData.number}
                onChange={handleInputChange}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-name">Nom de la table (optionnel)</Label>
              <Input
                id="edit-name"
                name="name"
                value={tableData.name}
                onChange={handleInputChange}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsEditDialogOpen(false)}>
                Annuler
              </Button>
              <Button type="submit" disabled={isEditLoading}>
                {isEditLoading ? "Mise à jour..." : "Mettre à jour"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default TablesTab;

interface DeleteTableButtonProps {
  onConfirm: () => void;
  disabled?: boolean;
  tableNumber: string;
}

const DeleteTableButton: React.FC<DeleteTableButtonProps> = ({ onConfirm, disabled, tableNumber }) => {
  const [open, setOpen] = useState(false);

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="h-9 w-9 p-0 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
          disabled={disabled}
          title="Supprimer la table"
          aria-label={`Supprimer la table ${tableNumber}`}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Supprimer cette table ?</AlertDialogTitle>
          <AlertDialogDescription>
            Cette action est irréversible et supprimera définitivement cette table.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Annuler</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => {
              onConfirm();
              setOpen(false);
            }}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90 active:bg-destructive/80"
          >
            Supprimer
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
