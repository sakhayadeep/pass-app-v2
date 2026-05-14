"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Nav } from "@/components/nav";
import { AutoLogout } from "@/components/auto-logout";
import { CookieConsentBanner } from "@/components/cookie-consent-banner";
import { useAuthStore } from "@/stores/auth-store";

const publicRoutes = ["/", "/register"];

export function ClientLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { isAuthenticated, isLoading, checkSession } = useAuthStore();

  useEffect(() => {
    checkSession();
  }, [checkSession]);

  const isProtectedRoute = !publicRoutes.includes(pathname);

  useEffect(() => {
    if (!isLoading) {
      if (!isAuthenticated && isProtectedRoute) {
        router.replace("/");
      } else if (isAuthenticated && !isProtectedRoute) {
        router.replace("/vault");
      }
    }
  }, [isLoading, isAuthenticated, isProtectedRoute, router]);

  const showSpinner =
    isLoading ||
    (isProtectedRoute && !isAuthenticated) ||
    (!isProtectedRoute && isAuthenticated);

  if (showSpinner) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center" role="status" aria-label="Loading">
        <div className="size-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <>
      <Nav />
      <AutoLogout />
      <CookieConsentBanner />
      <main id="main-content" className="flex-1">{children}</main>
    </>
  );
}
