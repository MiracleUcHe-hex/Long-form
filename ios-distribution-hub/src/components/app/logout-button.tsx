"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/client-api";

export function LogoutButton({ className }: { className?: string }) {
  const router = useRouter();
  return (
    <Button variant="ghost" className={className} onClick={() =>
      api("/api/auth/logout", "POST").then(() => { router.replace("/login"); router.refresh(); }, (error: Error) => toast.error(error.message))}>
      <LogOut /> Log out
    </Button>
  );
}
