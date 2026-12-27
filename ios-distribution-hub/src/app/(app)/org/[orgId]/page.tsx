import Link from "next/link";
import { AppIcon } from "@/components/app/app-icon";
import { PageHeader } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState, Meter } from "@/components/ui/feedback";
import { Table, Td, Th } from "@/components/ui/table";
import { must } from "@/lib/errors";
import { iconUrls, orgPlan } from "@/lib/queries";
import { requireOrg } from "@/lib/session";
import { DISTRIBUTION, INTEGRATION, METHOD, UPLOAD } from "@/lib/status";
import { formatBytes, formatDate } from "@/lib/utils";

export default async function Overview({ params }: PageProps<"/org/[orgId]">) {
  const { orgId } = await params;
  const { org, db } = await requireOrg(orgId);
  const [apps, members, releases, uploads, integration, usage] = await Promise.all([
    db.from("applications").select("id", { count: "exact", head: true }).eq("organization_id", orgId),
    db.from("organization_members").select("id", { count: "exact", head: true }).eq("organization_id", orgId),
    db.from("distribution_records").select("id, status, method, updated_at, applications!inner(name, icon_path), app_versions(version, build_number)").eq("organization_id", orgId).order("updated_at", { ascending: false }).limit(6),
    db.from("ipa_uploads").select("id, file_name, status, created_at").eq("organization_id", orgId).neq("status", "cancelled").order("created_at", { ascending: false }).limit(5),
    db.from("apple_integrations").select("status, last_synced_at").eq("organization_id", orgId).maybeSingle(),
    orgPlan(orgId),
  ]);
  const icons = await iconUrls(must(releases).map((r) => r.applications.icon_path));
  const base = `/org/${orgId}`;
  const connection = INTEGRATION[integration.data?.status ?? "disconnected"];
  return (
    <>
      <PageHeader title={org.name} action={<Button asChild><Link href={`${base}/uploads`}>Upload build</Link></Button>} />
      <div className="grid gap-6 lg:grid-cols-[1fr_18rem]">
        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader title="Recent releases" action={<Link href={`${base}/distribution`} className="text-sm text-muted hover:text-foreground">View all</Link>} />
            {must(releases).length === 0 ? (
              <EmptyState title="No releases yet" action={<Button asChild variant="outline"><Link href={`${base}/uploads`}>Upload a build</Link></Button>}>Upload and validate a build, then create a release to track it through Apple’s review.</EmptyState>
            ) : (
              <Table>
                <thead><tr><Th>Application</Th><Th>Build</Th><Th>Method</Th><Th>Status</Th></tr></thead>
                <tbody>{must(releases).map((r) => (
                  <tr key={r.id}>
                    <Td><Link href={`${base}/distribution/${r.id}`} className="flex items-center gap-3 font-medium hover:underline"><AppIcon className="size-8" url={icons.get(r.applications.icon_path ?? "")} />{r.applications.name}</Link></Td>
                    <Td className="whitespace-nowrap tabular-nums text-muted">{r.app_versions ? `${r.app_versions.version} (${r.app_versions.build_number})` : "None yet"}</Td>
                    <Td className="whitespace-nowrap text-muted">{METHOD[r.method]}</Td>
                    <Td><StatusBadge {...DISTRIBUTION[r.status]} /></Td>
                  </tr>
                ))}</tbody>
              </Table>
            )}
          </Card>
          <Card>
            <CardHeader title="Recent uploads" action={<Link href={`${base}/uploads`} className="text-sm text-muted hover:text-foreground">View all</Link>} />
            {must(uploads).length === 0 ? <EmptyState title="Nothing uploaded yet">Builds you upload are checked and listed here.</EmptyState> : (
              <ul className="divide-y">{must(uploads).map((u) => (
                <li key={u.id} className="flex items-center justify-between gap-4 px-4 py-3 text-sm sm:px-5"><span className="min-w-0"><span className="block truncate">{u.file_name}</span><span className="text-xs text-muted">{formatDate(u.created_at, true)}</span></span><StatusBadge {...UPLOAD[u.status]} /></li>
              ))}</ul>
            )}
          </Card>
        </div>
        <div className="space-y-6">
          <Card>
            <CardHeader title={`${usage.plan.name} plan`} />
            <CardBody className="space-y-4">
              <Meter label="Applications" used={apps.count ?? 0} max={usage.plan.max_applications} />
              <Meter label="Members" used={members.count ?? 0} max={usage.plan.max_members} />
              <Meter label="Storage" used={usage.storageUsed} max={usage.plan.max_storage_bytes} format={formatBytes} />
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="App Store Connect" />
            <CardBody className="space-y-3 text-sm">
              <StatusBadge {...connection} />
              <p className="text-muted">{integration.data?.last_synced_at ? `Last checked ${formatDate(integration.data.last_synced_at, true)}.` : "Connect your organization’s own account to deliver builds and follow review status."}</p>
              <Button asChild size="sm" variant="outline"><Link href={`${base}/integrations`}>{connection.tone === "ok" ? "Manage" : "Set up"}</Link></Button>
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}
