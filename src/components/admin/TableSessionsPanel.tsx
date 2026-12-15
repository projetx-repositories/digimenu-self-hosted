import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, ChevronRight, ReceiptText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent } from "@/components/ui/card";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "@/components/ui/sonner";
import { closeEmptyTableSession, getTableSessionBills, getTableSessionOrders, settleTableSession } from "@/services/tableSessionService";
import type { TableSessionBill } from "@/services/tableSessionService";
import type { Table } from "@/types/table";

const money = (value: number) => `${value.toLocaleString("fr-FR")} FCFA`;

function SessionOrders({ sessionId }: { sessionId: string }) {
  const { data = [], isLoading, isError, refetch } = useQuery({
    queryKey: ["admin", "table-session-orders", sessionId],
    queryFn: () => getTableSessionOrders(sessionId),
    refetchInterval: 15000,
  });

  if (isLoading) return <div role="status" aria-label="Chargement des commandes" className="px-4 pb-4"><Skeleton className="h-8 w-full" /></div>;
  if (isError) return <div className="px-4 pb-4 text-sm text-red-700">Commandes indisponibles <Button variant="link" onClick={() => void refetch()}>Réessayer</Button></div>;
  if (data.length === 0) return <p className="px-4 pb-4 text-sm text-slate-500">Aucune commande dans cette session</p>;

  return (
    <ul className="divide-y divide-[#E8E6E0] border-t border-[#E8E6E0] px-4 text-sm">
      {data.map((order) => (
        <li key={order.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
          <span className="font-medium text-slate-900">{order.customer_name}</span>
          <span className="text-slate-500">{order.status === "cancelled" ? "Annulée" : order.status}</span>
          <span className="tabular-nums text-slate-900">{money(order.total)}</span>
        </li>
      ))}
    </ul>
  );
}

export default function TableSessionsPanel({ restaurantId, tables }: { restaurantId: string; tables: Table[] }) {
  const queryClient = useQueryClient();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [toSettle, setToSettle] = useState<TableSessionBill | null>(null);
  const [toClose, setToClose] = useState<TableSessionBill | null>(null);
  const { data = [], isLoading, isError, refetch } = useQuery({
    queryKey: ["admin", "table-session-bills", restaurantId],
    queryFn: () => getTableSessionBills(restaurantId),
    enabled: Boolean(restaurantId),
    refetchInterval: 15000,
  });
  const settle = useMutation({
    mutationFn: settleTableSession,
    onSuccess: async () => {
      setToSettle(null);
      await queryClient.invalidateQueries({ queryKey: ["admin", "table-session-bills", restaurantId] });
      toast.success("Addition encaissée");
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Impossible d’encaisser cette addition"),
  });
  const closeEmpty = useMutation({
    mutationFn: closeEmptyTableSession,
    onSuccess: async () => {
      setToClose(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin", "table-session-bills", restaurantId] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "tables"] }),
      ]);
      toast.success("Session terminée, table libérée");
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Impossible de terminer cette session"),
  });
  const now = Date.now();
  const active = data.filter((session) => session.status === "open" && new Date(session.expires_at).getTime() > now);
  const toRegularize = data.filter((session) =>
    session.status !== "paid" &&
    (session.status === "expired" || new Date(session.expires_at).getTime() <= now) &&
    (session.total > 0 || session.pending_count > 0 || session.unfinished_count > 0),
  );
  const visible = [...active, ...toRegularize];

  return (
    <Card aria-labelledby="table-sessions-title">
      <CardContent className="p-0">
        <div className="flex items-center gap-3 border-b border-[#E8E6E0] bg-[#FCFCFA] px-4 py-4 sm:px-5">
          <ReceiptText className="h-4 w-4 text-[#722F37]" aria-hidden="true" />
          <h2 id="table-sessions-title" className="text-sm font-medium text-slate-900">Additions en cours</h2>
          {!isLoading && !isError && <span className="ml-auto text-xs tabular-nums text-slate-500">{active.length}</span>}
        </div>
        {isLoading && <div role="status" aria-label="Chargement des additions" className="space-y-2 p-5"><Skeleton className="h-6 w-2/3" /><Skeleton className="h-6 w-1/2" /></div>}
        {isError ? <div className="p-5 text-sm text-red-700">Additions indisponibles <Button variant="link" onClick={() => void refetch()}>Réessayer</Button></div> : null}
        {!isLoading && !isError && active.length === 0 ? <p className="p-5 text-sm text-slate-500">Aucune addition en cours</p> : null}
        <div className="divide-y divide-[#E8E6E0]">
          {visible.map((session, index) => {
            const table = tables.find((item) => item.id === session.table_id);
            const expired = session.status === "expired" || new Date(session.expires_at).getTime() <= Date.now();
            return (
              <div key={session.session_id}>
                {index === active.length && toRegularize.length > 0 ? (
                  <h3 className="border-t border-[#E8E6E0] bg-[#FCFCFA] px-4 py-3 text-sm font-medium text-slate-900 sm:px-5">
                    Sessions expirées à régulariser ({toRegularize.length})
                  </h3>
                ) : null}
                <div className="flex flex-wrap items-center gap-3 px-4 py-4 sm:px-5">
                  <Button variant="ghost" className="min-h-11 justify-start gap-2 px-1 text-slate-900" aria-expanded={expandedId === session.session_id}
                    onClick={() => setExpandedId(expandedId === session.session_id ? null : session.session_id)}>
                    {expandedId === session.session_id ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                    Table {table?.number ?? "—"}
                  </Button>
                  <span className="text-sm text-slate-500">{session.order_count} commande{session.order_count > 1 ? "s" : ""}</span>
                  {session.pending_count > 0 ? <span className="text-sm font-medium text-[#722F37]">{session.pending_count} à valider</span> : null}
                  {session.unfinished_count > 0 ? <span className="text-sm font-medium text-[#722F37]">{session.unfinished_count} commande{session.unfinished_count > 1 ? "s" : ""} à terminer ou annuler</span> : null}
                  <span className="text-sm text-slate-500">{expired ? "Expirée" : `Expire à ${new Date(session.expires_at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`}</span>
                  <strong className="ml-auto tabular-nums text-slate-900">{money(session.total)}</strong>
                  {session.status === "open" && session.order_count === 0 ? (
                    <Button size="sm" variant="outline" disabled={closeEmpty.isPending} onClick={() => setToClose(session)}>
                      Libérer la table
                    </Button>
                  ) : null}
                  <Button size="sm" variant="outline" disabled={settle.isPending || session.order_count === 0 || session.unfinished_count > 0} onClick={() => setToSettle(session)}>Encaisser</Button>
                </div>
                {expandedId === session.session_id ? <SessionOrders sessionId={session.session_id} /> : null}
              </div>
            );
          })}
        </div>
      </CardContent>
      <AlertDialog open={Boolean(toSettle)} onOpenChange={(open) => { if (!open && !settle.isPending) setToSettle(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Encaisser l’addition ?</AlertDialogTitle>
            <AlertDialogDescription>La session sera clôturée. Montant actuel {money(toSettle?.total ?? 0)}.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={settle.isPending}>Annuler</AlertDialogCancel>
            <AlertDialogAction disabled={settle.isPending} onClick={(event) => { event.preventDefault(); if (toSettle) settle.mutate(toSettle.session_id); }}>Confirmer l’encaissement</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={Boolean(toClose)} onOpenChange={(open) => { if (!open && !closeEmpty.isPending) setToClose(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Libérer cette table ?</AlertDialogTitle>
            <AlertDialogDescription>
              Aucune commande à régler dans cette session. La session sera terminée et la table pourra accueillir un nouveau client.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={closeEmpty.isPending}>Annuler</AlertDialogCancel>
            <AlertDialogAction disabled={closeEmpty.isPending} onClick={(event) => { event.preventDefault(); if (toClose) closeEmpty.mutate(toClose.session_id); }}>
              Terminer la session
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
