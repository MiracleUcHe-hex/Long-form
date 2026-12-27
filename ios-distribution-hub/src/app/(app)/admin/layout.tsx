import type { ReactNode } from "react";
import type { NavItem } from "@/components/app/shell";
import { Workspace } from "@/components/app/workspace";
import { requireAdmin } from "@/lib/session";

const NAV: NavItem[] = [
  { label: "Overview", href: "/admin", icon: "LayoutDashboard" },
  { label: "Organizations", href: "/admin/organizations", icon: "Building2" },
  { label: "Users", href: "/admin/users", icon: "Users" },
  { label: "Applications", href: "/admin/applications", icon: "AppWindow" },
  { label: "Jobs", href: "/admin/jobs", icon: "ClipboardList" },
  { label: "Payments", href: "/admin/billing", icon: "CreditCard" },
  { label: "Plans", href: "/admin/plans", icon: "Tags" },
  { label: "Audit log", href: "/admin/audit", icon: "Shield" },
];

export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireAdmin();
  return <Workspace nav={NAV} current="admin">{children}</Workspace>;
}
