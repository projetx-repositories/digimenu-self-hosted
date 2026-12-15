import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface AdminPageHeaderProps {
  title: string;
  description?: string;
  icon?: LucideIcon;
  action?: React.ReactNode;
  toolbar?: React.ReactNode;
  className?: string;
}

const AdminPageHeader = ({
  title,
  description,
  icon: Icon,
  action,
  toolbar,
  className,
}: AdminPageHeaderProps) => (
  <header
    data-admin-page-header="true"
    className={cn(
      "border-b border-[#E8E6E0] pb-5 sm:pb-6",
      className,
    )}
  >
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex min-w-0 items-center gap-3">
        {Icon && (
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-primary/15 bg-primary/10 text-primary">
            <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
          </div>
        )}
        <div className="min-w-0 max-w-2xl">
          <h1 className="font-heading text-[28px] font-medium leading-[1.1] tracking-tight text-slate-950 sm:text-[32px]">
            {title}
          </h1>
          {description && (
            <p className="mt-2 text-sm leading-5 text-slate-600">{description}</p>
          )}
        </div>
      </div>
      {action && <div aria-label="Actions de la page" className="flex max-w-full flex-wrap items-center gap-2">{action}</div>}
    </div>
    {toolbar && (
      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        {toolbar}
      </div>
    )}
  </header>
);

export default AdminPageHeader;
