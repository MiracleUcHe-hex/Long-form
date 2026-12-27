import Link from "next/link";
import { AutoRefresh } from "@/components/app/auto-refresh";
import { PageHeader, Pager, PAGE_SIZE, pageRange } from "@/components/app/page";
import { Uploader } from "@/components/app/uploader";
import { StatusBadge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { Alert, EmptyState } from "@/components/ui/feedback";
import { Table, Td, Th } from "@/components/ui/table";
import { env } from "@/lib/env";
import { must } from "@/lib/errors";
import { can } from "@/lib/permissions";
import { orgPlan } from "@/lib/queries";
import { requireOrg } from "@/lib/session";
import { UPLOAD } from "@/lib/status";
import { formatBytes, formatDate } from "@/lib/utils";

export default async function Uploads({ params, searchParams }: PageProps<"/org/[orgId]/uploads">) {
  const { orgId } = await params;
  const { db, member, org } = await requireOrg(orgId);
  const { page, from, to } = pageRange((await searchParams).page);
  const [result, { plan }] = await Promise.all([
    db.from("ipa_uploads").select("*, applications(name), app_versions(version, build_number), profiles(full_name, email)").eq("organization_id", orgId).order("created_at", { ascending: false }).range(from, to),
    orgPlan(orgId),
  ]);
  const uploads = must(result);
  return (
    <>
      <AutoRefresh active={uploads.some((u) => u.status === "uploaded" || u.status === "validating")} />
      <PageHeader title="Uploads" description="Each file is checked in an isolated process before it becomes a version. Nothing in it is ever run." />
      <div className="space-y-6">
        {can(member, "apps.upload") && !org.suspended_at
          ? <Uploader orgId={orgId} maxBytes={Math.min(plan.max_upload_bytes, env().MAX_IPA_SIZE_MB * 1048576)} />
          : <Alert>You can view uploads. Ask an owner for the “Upload builds” permission to add new ones.</Alert>}
        <Card>
          <CardHeader title="Upload history" />
          {uploads.length === 0 ? <EmptyState title="No uploads yet">Files you upload, including ones that fail validation, stay listed here.</EmptyState> : (
            <Table>
              <thead><tr><Th>File</Th><Th>Result</Th><Th>Status</Th><Th>Uploaded</Th></tr></thead>
              <tbody>{uploads.slice(0, PAGE_SIZE).map((u) => (
                <tr key={u.id}>
                  <Td><span className="block max-w-56 truncate" title={u.file_name}>{u.file_name}</span><span className="text-xs text-muted">{formatBytes(u.file_size)}</span></Td>
                  <Td className="min-w-52 max-w-sm">{u.status === "completed" && u.application_id
                    ? <Link href={`/org/${orgId}/apps/${u.application_id}`} className="underline underline-offset-4">{u.applications?.name}{u.app_versions && ` ${u.app_versions.version} (${u.app_versions.build_number})`}</Link>
                    : <span className="text-muted">{u.error_message ?? "–"}</span>}</Td>
                  <Td><StatusBadge {...UPLOAD[u.status]} /></Td>
                  <Td className="text-muted"><span className="whitespace-nowrap">{formatDate(u.created_at, true)}</span>{u.profiles && <span className="block text-xs">{u.profiles.full_name || u.profiles.email}</span>}</Td>
                </tr>
              ))}</tbody>
            </Table>
          )}
        </Card>
        <Pager page={page} hasMore={uploads.length > PAGE_SIZE} path={`/org/${orgId}/uploads`} />
      </div>
    </>
  );
}
