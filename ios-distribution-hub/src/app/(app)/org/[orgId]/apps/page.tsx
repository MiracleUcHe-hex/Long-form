import Link from "next/link";
import { AppIcon } from "@/components/app/app-icon";
import { PageHeader } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";
import { Table, Td, Th } from "@/components/ui/table";
import { must } from "@/lib/errors";
import { iconUrls } from "@/lib/queries";
import { requireOrg } from "@/lib/session";
import { DISTRIBUTION } from "@/lib/status";
import { formatDate } from "@/lib/utils";

export default async function Applications({ params }: PageProps<"/org/[orgId]/apps">) {
  const { orgId } = await params;
  const { db } = await requireOrg(orgId);
  const apps = must(await db.from("applications")
    .select("id, name, bundle_identifier, icon_path, updated_at, current:app_versions!applications_current_version_fkey(version, build_number), distribution_records(status, created_at)")
    .eq("organization_id", orgId).order("updated_at", { ascending: false })
    .order("created_at", { referencedTable: "distribution_records", ascending: false }).limit(1, { referencedTable: "distribution_records" }));
  const icons = await iconUrls(apps.map((a) => a.icon_path));
  return (
    <>
      <PageHeader title="Applications" description="Created automatically from the builds you upload." action={<Button asChild><Link href={`/org/${orgId}/uploads`}>Upload build</Link></Button>} />
      <Card>
        {apps.length === 0 ? (
          <EmptyState title="No applications yet" action={<Button asChild><Link href={`/org/${orgId}/uploads`}>Upload your first build</Link></Button>}>Upload a signed IPA. We read its name, icon and bundle identifier and create the application for you.</EmptyState>
        ) : (
          <Table>
            <thead><tr><Th>Application</Th><Th>Current version</Th><Th>Latest release</Th><Th>Updated</Th></tr></thead>
            <tbody>{apps.map((app) => (
              <tr key={app.id}>
                <Td><Link href={`/org/${orgId}/apps/${app.id}`} className="group flex items-center gap-3"><AppIcon url={icons.get(app.icon_path ?? "")} /><span className="min-w-0"><span className="block font-medium group-hover:underline">{app.name}</span><span className="block font-mono text-xs text-muted">{app.bundle_identifier}</span></span></Link></Td>
                <Td className="whitespace-nowrap tabular-nums">{app.current ? `${app.current.version} (${app.current.build_number})` : "–"}</Td>
                <Td>{app.distribution_records[0] ? <StatusBadge {...DISTRIBUTION[app.distribution_records[0].status]} /> : <span className="text-muted">None</span>}</Td>
                <Td className="whitespace-nowrap text-muted">{formatDate(app.updated_at)}</Td>
              </tr>
            ))}</tbody>
          </Table>
        )}
      </Card>
    </>
  );
}
