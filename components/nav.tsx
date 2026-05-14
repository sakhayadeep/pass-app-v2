"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Key, Settings, LogOut, Plus, FolderClosed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { ThemeToggle } from "@/components/theme-toggle";
import { useAuthStore } from "@/stores/auth-store";

export function Nav() {
  const router = useRouter();
  const { isAuthenticated, user, logout } = useAuthStore();

  if (!isAuthenticated) return null;

  return (
    <header className="sticky top-0 z-50 border-b bg-background">
      <div className="mx-auto flex h-14 max-w-5xl items-center gap-4 px-4">
        <Link
          href="/vault"
          className="flex items-center gap-2 font-semibold tracking-tight"
        >
          <Key className="size-5" />
          PassApp
        </Link>

        <nav className="ml-auto flex items-center gap-1">
          <Tooltip>
            <TooltipTrigger
              render={
                <Button variant="ghost" size="sm" onClick={() => router.push("/vault/new")}>
                  <Plus className="size-4" />
                  <span className="hidden sm:inline">New</span>
                </Button>
              }
            />
            <TooltipContent>Add new entry</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger
              render={
                <Button variant="ghost" size="sm" onClick={() => router.push("/vault")}>
                  <FolderClosed className="size-4" />
                  <span className="hidden sm:inline">Vault</span>
                </Button>
              }
            />
            <TooltipContent>Vault</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger
              render={
                <Button variant="ghost" size="sm" onClick={() => router.push("/settings")}>
                  <Settings className="size-4" />
                  <span className="hidden sm:inline">Settings</span>
                </Button>
              }
            />
            <TooltipContent>Settings</TooltipContent>
          </Tooltip>

          <ThemeToggle />

          {user && (
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button variant="ghost" size="sm" onClick={logout} aria-label="Sign out">
                    <LogOut className="size-4" />
                  </Button>
                }
              />
              <TooltipContent>Sign out</TooltipContent>
            </Tooltip>
          )}
        </nav>
      </div>
    </header>
  );
}
