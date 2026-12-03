"use client";

import React, { useCallback, useState } from "react";
import { LogOutIcon, MoreVerticalIcon } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from "@/components/ui/sidebar";
import { InactivityWarning } from "./auth/InactivityWarning";
import { useAuth } from "@/contexts/AuthContext";

export function NavUser({ user }: { user: { name: string; email: string; avatar: string } }) {
  const { isMobile } = useSidebar();
  const { signOut } = useAuth();
  const [showInactivityModal, setShowInactivityModal] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const closeModalSafely = useCallback(() => {
    setShowInactivityModal(false);
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }, []);

  const handleContinue = useCallback(() => closeModalSafely(), [closeModalSafely]);
  const handleLogout = useCallback(async () => {
    closeModalSafely();
    await signOut();
  }, [closeModalSafely, signOut]);
  const handleLogoutClick = useCallback(() => {
    setDropdownOpen(false);
    setShowInactivityModal(true);
  }, []);

  return (
    <>
      <SidebarMenu>
        <SidebarMenuItem>
          <DropdownMenu open={dropdownOpen} onOpenChange={setDropdownOpen}>
            <DropdownMenuTrigger asChild>
              <SidebarMenuButton
                size="lg"
                className="group h-12 rounded-md border border-transparent transition-colors duration-150 hover:bg-[#F1F0EC] data-[state=open]:border-[#E8E6E0] data-[state=open]:bg-[#F7F7F5]"
              >
                <div className="flex w-full items-center gap-3 px-1">
                  <Avatar className="h-8 w-8 rounded-md border border-[#E7D9DA]">
                    <AvatarImage src={user.avatar} alt={user.name} />
                    <AvatarFallback className="rounded-md bg-[#F6EFEF] text-sm font-semibold text-[#722F37]">
                      {user.email.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex min-w-0 flex-1 flex-col text-left leading-tight">
                    <span className="truncate text-sm font-medium text-slate-900">{user.name}</span>
                    <span className="truncate text-xs text-slate-500">{user.email}</span>
                  </div>
                  <MoreVerticalIcon className="ml-auto h-4 w-4 text-slate-400 group-hover:text-slate-600" aria-hidden="true" />
                </div>
              </SidebarMenuButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              className="w-[--radix-dropdown-menu-trigger-width] min-w-56 rounded-lg border-[#E8E6E0] shadow-[0_8px_24px_rgb(41_37_32_/_0.08)]"
              side={isMobile ? "bottom" : "right"}
              align="end"
              sideOffset={8}
            >
              <DropdownMenuLabel className="p-0 font-normal">
                <div className="flex items-center gap-3 px-3 py-3 text-left">
                  <Avatar className="h-9 w-9 rounded-md border border-[#E7D9DA]">
                    <AvatarImage src={user.avatar} alt={user.name} />
                    <AvatarFallback className="rounded-md bg-[#F6EFEF] font-semibold text-[#722F37]">
                      {user.email.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex min-w-0 flex-1 flex-col text-left leading-tight">
                    <span className="truncate text-sm font-medium text-slate-900">{user.name}</span>
                    <span className="truncate text-xs text-slate-500">{user.email}</span>
                  </div>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator className="my-1" />
              <DropdownMenuItem onClick={handleLogoutClick} className="mx-1 cursor-pointer rounded-md text-red-700 focus:bg-red-50 focus:text-red-700">
                <LogOutIcon className="mr-2 h-4 w-4" aria-hidden="true" />
                Se déconnecter
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarMenuItem>
      </SidebarMenu>

      <InactivityWarning isOpen={showInactivityModal} onContinue={handleContinue} onLogout={handleLogout} />
    </>
  );
}
