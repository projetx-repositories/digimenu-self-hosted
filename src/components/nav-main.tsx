import { type LucideIcon } from "lucide-react";
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { Link, useLocation } from "react-router-dom";

type NavigationItem = {
  title: string;
  url: string;
  icon?: LucideIcon;
  section?: string;
};

export function NavMain({ items, onItemHover }: { items: NavigationItem[]; onItemHover?: (url: string) => void }) {
  const location = useLocation();
  const groupedItems = items.reduce<Record<string, NavigationItem[]>>((groups, item) => {
    const section = item.section || "Navigation";
    (groups[section] ||= []).push(item);
    return groups;
  }, {});

  return (
    <nav aria-label="Navigation administrateur" className="space-y-5 py-2">
      {Object.entries(groupedItems).map(([section, sectionItems]) => (
        <SidebarGroup key={section} className="p-0">
          <SidebarGroupLabel className="h-auto px-3 pb-2 pt-0 text-xs font-medium text-slate-500">
            {section}
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="gap-1">
              {sectionItems.map((item) => {
                const isActive = location.pathname === item.url;

                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      tooltip={item.title}
                      asChild
                      isActive={isActive}
                      className={`group relative h-9 rounded-md pl-3 transition-colors duration-150 ${isActive
                        ? "border border-[#E7D9DA] bg-[#F6EFEF] font-medium text-[#722F37]"
                        : "text-slate-600 hover:bg-[#F1F0EC] hover:text-slate-950"
                      }`}
                    >
                      <Link to={item.url} onMouseEnter={() => onItemHover?.(item.url)} onFocus={() => onItemHover?.(item.url)}>
                        {item.icon && (
                          <item.icon className={`h-4 w-4 ${isActive ? "text-[#722F37]" : "text-slate-400 group-hover:text-slate-600"}`} aria-hidden="true" />
                        )}
                        <span>{item.title}</span>
                        {isActive && <span aria-hidden="true" className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-r bg-[#722F37]" />}
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      ))}
    </nav>
  );
}
