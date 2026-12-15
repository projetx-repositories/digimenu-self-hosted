import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

interface DashboardMetricsProps {
  todayOrders: number;
  activeOrders: number;
  todayRevenue: number;
  totalMenuItems: number;
  activeTables: number;
  inactiveTables: number;
  totalTables: number;
  alertCount?: number;
}

interface DashboardMetric {
  label: string;
  value: string | number;
  detail: string;
  suffix?: string;
  accented?: boolean;
}

type MetricView = "activity" | "tables";

const DashboardMetrics: React.FC<DashboardMetricsProps> = ({
  todayOrders,
  activeOrders,
  todayRevenue,
  totalMenuItems,
  activeTables,
  inactiveTables,
  totalTables,
  alertCount = 0,
}) => {
  const [view, setView] = React.useState<MetricView>("activity");
  const tableAvailability = totalTables ? Math.round((activeTables / totalTables) * 100) : 100;
  const activityMetrics: DashboardMetric[] = [
    { label: "Commandes", value: todayOrders, detail: "Aujourd'hui" },
    { label: "En cours", value: activeOrders, detail: "À traiter" },
    {
      label: "Chiffre d'affaires",
      value: todayRevenue.toLocaleString("fr-FR"),
      suffix: "FCFA",
      detail: "Aujourd'hui",
      accented: true,
    },
    { label: "Plats à la carte", value: totalMenuItems, detail: "Disponibles" },
  ];
  const tableMetrics: DashboardMetric[] = [
    { label: "Disponibilité", value: `${tableAvailability}%`, detail: "Tables actives", accented: true },
    { label: "Tables actives", value: activeTables, detail: "Disponibles à la commande" },
    { label: "Tables indisponibles", value: inactiveTables, detail: "À réactiver si besoin" },
    { label: "Tables configurées", value: totalTables, detail: "Au total" },
  ];
  const metrics = view === "tables" ? tableMetrics : activityMetrics;

  return (
    <section aria-labelledby="dashboard-metrics-title">
      <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="dashboard-metrics-title" className="text-sm font-medium text-slate-900">
            {view === "tables" ? "Disponibilité des tables" : "Activité du jour"}
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            {view === "tables" ? "Une table indisponible n'est pas une alerte par défaut" : "L'essentiel du service en un coup d'œil"}
          </p>
        </div>
        <div className="inline-flex w-fit rounded-lg border border-border bg-card p-1" role="group" aria-label="Vue des indicateurs">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setView("activity")}
            aria-pressed={view === "activity"}
            className={view === "activity" ? "bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary" : "text-muted-foreground"}
          >
            Activité
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setView("tables")}
            aria-pressed={view === "tables"}
            className={view === "tables" ? "bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary" : "text-muted-foreground"}
          >
            Tables
            <span className="min-w-5 rounded bg-muted px-1.5 py-0.5 text-xs tabular-nums text-muted-foreground"><span className="sr-only">Alertes : </span>{alertCount}</span>
            <span className="sr-only">alerte{alertCount > 1 ? "s" : ""}</span>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => (
          <Card key={metric.label} className="min-h-[132px]">
            <CardContent className="flex h-full flex-col justify-between p-5">
              <p className="text-sm font-medium text-slate-600">{metric.label}</p>
              <div>
                <p className={`text-3xl font-semibold tracking-tight tabular-nums ${metric.accented ? "text-primary" : "text-slate-950"}`}>
                  {metric.value}{metric.suffix ? <span className="ml-1 text-base font-medium">{metric.suffix}</span> : null}
                </p>
                <p className="mt-1 text-xs text-slate-500">{metric.detail}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
};

export default DashboardMetrics;
