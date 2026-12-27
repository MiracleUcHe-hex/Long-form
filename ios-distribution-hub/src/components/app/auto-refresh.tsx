"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Re-renders the page while background work is in progress and the tab is visible. */
export function AutoRefresh({ active }: { active: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => document.visibilityState === "visible" && router.refresh(), 3000);
    return () => clearInterval(timer);
  }, [active, router]);
  return null;
}
