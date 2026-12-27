import { Download, Trash2 } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ConfirmButton } from "@/components/app/action-button";
import { AppIcon } from "@/components/app/app-icon";
import { AutoRefresh } from "@/components/app/auto-refresh";
import { Facts, PageHeader } from "@/components/app/page";
import { Uploader } from "@/components/app/uploader";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Alert, EmptyState } from "@/components/ui/feedback";
import { Table, Td, Th } from "@/components/ui/table";
import { env } from "@/lib/env";
import { must } from "@/lib/errors";
import type { SigningInfo } from "@/ipa/types";
import { can } from "@/lib/permissions";
import { iconUrls, orgPlan } from "@/lib/queries";
import { requireOrg } from "@/lib/session";
import { DISTRIBUTION, METHOD, SIGNING, UPLOAD } from "@/lib/status";
import { formatBytes, formatDate } from "@/lib/utils";

export default async function Application({ params }: PageProps<"/org/[orgId]/apps/[appId]">) {
  const { orgId, appId } = await params;
  const { db, member } = await requireOrg(orgId);
  const { data: app } = await db.from("applications").select("*").eq("id", appId).eq("organization_id", orgId).maybeSingle();
  if (!app) notFound();
  const [versionsResult, releasesResult, uploadResult, icons, { plan }] = await Promise.all([
    db.from("app_versions").select("*, profiles(full_name, email)").eq("application_id", appId).order("created_at", { ascending: false }),
    db.from("distribution_records").select("id, status, method, app_version_id, created_at, app_versions(version, build_number)").eq("application_id", appId).order("created_at", { ascending: false }),
    db.from("ipa_uploads").select("id, file_name, status, error_message, created_at").eq("application_id", appId).neq("status", "cancelled").order("created_at", { ascending: false }).limit(5),
    iconUrls([app.icon_path]),
    orgPlan(orgId),
  ]);
  const versions = must(versionsResult);
  const releases = must(releasesResult);
  const uploads = must(uploadResult);
  const current = versions.find((v) => v.id === app.current_version_id) ?? versions[0];
  const signing = current?.signing as unknown as SigningInfo | undefined;
  const base = `/org/${orgId}`;
  return (
    <>
      <AutoRefresh active={uploads.some((u) => u.status === "uploaded" || u.status === "validating")} />
      <PageHeader
        title={<span className="flex items-center gap-3"><AppIcon url={icons.get(app.icon_path ?? "")} className="size-12" /><span>{app.name}<span className="block font-mono text-xs font-normal text-muted">{app.bundle_identifier}</span></span></span>}
        action={<>
          {can(member, "distribution.manage") && current && <Button asChild><Link href={`${base}/distribution/new?app=${app.id}`}>Create release</Link></Button>}
          {can(member, "apps.manage") && releases.length === 0 && (
            <ConfirmButton variant="outline" method="DELETE" action={`/api/orgs/${orgId}/apps/${app.id}`} title={`Delete ${app.name}?`} description="All of its versions and stored files are permanently deleted." confirm="Delete application" success="Application deleted" redirectTo={`${base}/apps`}>Delete</ConfirmButton>
          )}
        </>}
      />
      <div className="space-y-6">
        {current && (
          <Card>
            <CardHeader title="Current version" action={<StatusBadge label="Validated" tone="ok" />} />
            <CardBody className="space-y-5">
              <Facts items={[
                ["Version", current.version], ["Build number", current.build_number],
                ["File size", formatBytes(current.file_size)], ["Uploaded", formatDate(current.created_at, true)],
                ["Devices", current.device_families.join(", ")], ["Minimum iOS version", current.minimum_os_version],
                ["Built with", current.sdk_version], ["Required capabilities", current.required_capabilities.join(", ")],
                ["Signed for", SIGNING[signing?.type ?? "unknown"]], ["Signing team", signing?.team_id && `${signing.team_name ?? ""} (${signing.team_id})`],
                ["Provisioning profile", signing?.profile_name && `${signing.profile_name}, expires ${formatDate(signing.profile_expires_at)}`],
                ["Distribution status", releases[0] ? <StatusBadge key="s" {...DISTRIBUTION[releases[0].status]} /> : "No release yet"],
              ]} />
              <div><p className="text-xs text-muted">SHA-256</p><p className="mt-0.5 break-all font-mono text-xs">{current.sha256}</p></div>
              {current.warnings.length > 0 && <Alert tone="warn" title="Before you release this build"><ul className="list-disc pl-4">{current.warnings.map((w) => <li key={w}>{w}</li>)}</ul></Alert>}
            </CardBody>
          </Card>
        )}
        <Card>
          <CardHeader title="Versions" />
          {versions.length === 0 ? <EmptyState title="No versions stored">Every version was deleted. Upload a new build to continue.</EmptyState> : (
            <Table>
              <thead><tr><Th>Version</Th><Th>Size</Th><Th>Signed for</Th><Th>Uploaded</Th><Th><span className="sr-only">Actions</span></Th></tr></thead>
              <tbody>{versions.map((v) => (
                <tr key={v.id}>
                  <Td className="whitespace-nowrap font-medium tabular-nums">{v.version} ({v.build_number})</Td>
                  <Td className="whitespace-nowrap text-muted">{formatBytes(v.file_size)}</Td>
                  <Td className="text-muted">{SIGNING[(v.signing as unknown as SigningInfo).type]}</Td>
                  <Td className="text-muted">{formatDate(v.created_at)}{v.profiles && ` by ${v.profiles.full_name || v.profiles.email}`}</Td>
                  <Td><div className="flex justify-end gap-1">
                    {can(member, "apps.download") && <Button asChild size="icon" variant="ghost"><a href={`/api/orgs/${orgId}/versions/${v.id}`} aria-label={`Download ${v.version} (${v.build_number})`}><Download /></a></Button>}
                    {can(member, "apps.manage") && !releases.some((r) => r.app_version_id === v.id) && (
                      <ConfirmButton size="icon" variant="ghost" method="DELETE" action={`/api/orgs/${orgId}/versions/${v.id}`} title={`Delete ${v.version} (${v.build_number})?`} description="The stored file is permanently deleted." confirm="Delete version" success="Version deleted"><Trash2 /><span className="sr-only">Delete {v.version} ({v.build_number})</span></ConfirmButton>
                    )}
                  </div></Td>
                </tr>
              ))}</tbody>
            </Table>
          )}
        </Card>
        {releases.length > 0 && (
          <Card>
            <CardHeader title="Releases" />
            <Table>
              <thead><tr><Th>Build</Th><Th>Method</Th><Th>Status</Th><Th>Created</Th></tr></thead>
              <tbody>{releases.map((r) => (
                <tr key={r.id}><Td><Link href={`${base}/distribution/${r.id}`} className="font-medium tabular-nums underline-offset-4 hover:underline">{r.app_versions ? `${r.app_versions.version} (${r.app_versions.build_number})` : "No build yet"}</Link></Td><Td className="text-muted">{METHOD[r.method]}</Td><Td><StatusBadge {...DISTRIBUTION[r.status]} /></Td><Td className="whitespace-nowrap text-muted">{formatDate(r.created_at)}</Td></tr>
              ))}</tbody>
            </Table>
          </Card>
        )}
        {can(member, "apps.upload") && (
          <Card>
            <CardHeader title="Upload a new version" description={`The build must use the bundle identifier ${app.bundle_identifier}.`} />
            <CardBody className="space-y-4">
              <Uploader orgId={orgId} applicationId={app.id} maxBytes={Math.min(plan.max_upload_bytes, env().MAX_IPA_SIZE_MB * 1048576)} />
              {uploads.length > 0 && <ul className="divide-y text-sm">{uploads.map((u) => (
                <li key={u.id} className="flex items-start justify-between gap-4 py-3"><span className="min-w-0"><span className="block truncate">{u.file_name}</span><span className="text-xs text-muted">{u.error_message ?? formatDate(u.created_at, true)}</span></span><StatusBadge {...UPLOAD[u.status]} /></li>
              ))}</ul>}
            </CardBody>
          </Card>
        )}
      </div>
    </>
  );
}
