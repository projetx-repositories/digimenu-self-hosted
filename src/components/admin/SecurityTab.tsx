import { Link } from "react-router-dom";
import { ArrowRight, Table2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { Table } from "@/types/table";

interface SecurityTabProps {
  tables: Table[];
}

const SecurityTab = ({ tables }: SecurityTabProps) => {
  const tableList = Array.isArray(tables) ? tables : [];

  return (
    <section aria-labelledby="table-detail-title">
      <Card>
      <CardHeader className="flex flex-col gap-4 border-b border-[#E8E6E0] pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <CardTitle id="table-detail-title" className="text-lg font-semibold">Détail des tables</CardTitle>
          <CardDescription>Consultez l'état de chaque table configurée pour les commandes sur place</CardDescription>
        </div>
        <Button asChild variant="outline" size="sm" className="w-fit border-primary/20 text-primary hover:bg-primary/10 hover:text-primary">
          <Link to="/admin/tables">
            Gérer les tables
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
      </CardHeader>

      <CardContent className="pt-5">
        <div className="overflow-hidden rounded-lg border border-[#E8E6E0]">
          <div className="flex items-center justify-between border-b border-[#E8E6E0] bg-[#F7F7F5] px-4 py-3">
            <p className="text-sm font-medium text-slate-900">État détaillé</p>
            <span className="text-xs tabular-nums text-slate-500">{tableList.length} table(s)</span>
          </div>

          {tableList.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center">
              <Table2 className="h-6 w-6 text-slate-300" aria-hidden="true" />
              <p className="text-sm text-slate-500">Aucune table configurée pour le moment</p>
            </div>
          ) : (
            <ScrollArea className="max-h-[280px]">
              <div className="divide-y divide-[#E8E6E0]">
                {tableList.map((table) => (
                  <div key={table.id} className="flex items-center justify-between gap-4 px-4 py-3 transition-colors hover:bg-[#F7F7F5]">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">Table {table.number}{table.name ? ` · ${table.name}` : ""}</p>
                      <p className="mt-0.5 text-xs text-slate-500">Créée le {new Date(table.created_at).toLocaleDateString("fr-FR")}</p>
                    </div>
                    <span className={`shrink-0 text-xs font-medium ${table.is_active ? "text-emerald-700" : "text-slate-500"}`}>
                      {table.is_active ? "Active" : "Inactive"}
                    </span>
                  </div>
                ))}
              </div>
            </ScrollArea>
          )}
        </div>
      </CardContent>
      </Card>
    </section>
  );
};

export default SecurityTab;
