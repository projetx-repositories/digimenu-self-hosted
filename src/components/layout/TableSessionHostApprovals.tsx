import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Clock3, Users, X } from "lucide-react";
import { toast } from "@/components/ui/sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { listTableSessionJoinRequests, decideTableSessionJoinRequest } from "@/services/tableSessionMembershipService";

interface TableSessionHostApprovalsProps {
  restaurantId: string;
}

const TableSessionHostApprovals = ({ restaurantId }: TableSessionHostApprovalsProps) => {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const queryKey = ["table-session-host-approvals", restaurantId];
  const { data: requests = [] } = useQuery({
    queryKey,
    queryFn: () => listTableSessionJoinRequests(restaurantId),
    refetchInterval: 3000,
    refetchIntervalInBackground: false,
    staleTime: 1000,
  });
  const decision = useMutation({
    mutationFn: ({ requestId, approve }: { requestId: string; approve: boolean }) =>
      decideTableSessionJoinRequest(requestId, approve),
    onSuccess: async (_, variables) => {
      await queryClient.invalidateQueries({ queryKey });
      toast.success(variables.approve ? "Accès à la table autorisé." : "Demande refusée.");
    },
    onError: () => toast.error("Cette demande a expiré. Actualisez la liste."),
  });

  if (!requests.length && !open) return null;

  return (
    <>
      <Button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-24 right-4 z-40 h-12 rounded-full bg-primary px-4 text-primary-foreground shadow-xl hover:bg-primary/90 lg:bottom-5 lg:right-5 lg:px-5"
        aria-label={`${requests.length} demande${requests.length === 1 ? "" : "s"} d’accès à une table`}
      >
        <Users aria-hidden="true" />
        Demandes à valider
        <span className="grid min-w-6 place-items-center rounded-full bg-background px-1.5 py-0.5 text-xs font-bold text-foreground">
          {requests.length}
        </span>
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Accès à la table</DialogTitle>
            <DialogDescription>
              Vous êtes le premier appareil de cette session. Validez chaque nouvel appareil avant sa commande.
            </DialogDescription>
          </DialogHeader>
          {requests.length ? (
            <ul className="space-y-3">
              {requests.map((request) => (
                <li key={request.request_id} className="rounded-xl border bg-card p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{request.customer_name}</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Table {request.table_number}
                        {request.phone_suffix ? ` · téléphone se terminant par ${request.phone_suffix}` : ""}
                      </p>
                      <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Clock3 className="size-3.5" aria-hidden="true" />
                        Expire {new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" }).format(new Date(request.expires_at))}
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={decision.isPending}
                      onClick={() => decision.mutate({ requestId: request.request_id, approve: false })}
                    >
                      <X aria-hidden="true" /> Refuser
                    </Button>
                    <Button
                      type="button"
                      disabled={decision.isPending}
                      onClick={() => decision.mutate({ requestId: request.request_id, approve: true })}
                    >
                      <Check aria-hidden="true" /> Autoriser
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-lg bg-muted p-4 text-sm text-muted-foreground">Aucune demande en attente.</p>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};

export default TableSessionHostApprovals;
