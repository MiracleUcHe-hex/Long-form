import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { ActionButton, ConfirmButton } from "@/components/app/action-button";
import { AutoRefresh } from "@/components/app/auto-refresh";
import { Facts, PageHeader } from "@/components/app/page";
import { AttachBuildForm, ReleaseDetailsForm } from "@/components/app/release-forms";
import { ReleaseTrack } from "@/components/app/release-track";
import { Uploader } from "@/components/app/uploader";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Alert } from "@/components/ui/feedback";
import { env } from "@/lib/env";
import { must } from "@/lib/errors";
import { can } from "@/lib/permissions";
import { orgPlan } from "@/lib/queries";
import { requireOrg } from "@/lib/session";
import { DISTRIBUTION, METHOD } from "@/lib/status";
import { formatDate } from "@/lib/utils";

const SOURCE = { user: "Your team", system: "Platform", apple: "App Store Connect" };

export default async function Release({ params }: PageProps<"/org/[orgId]/distribution/[recordId]">) {
  const { orgId, recordId } = await params;
  const { db, member, org } = await requireOrg(orgId);
  const { data: record } = await db.from("distribution_records")
    .select("*, applications!inner(id, name, bundle_identifier, apple_app_id), app_versions(id, version, build_number, signing)")
    .eq("id", recordId).eq("organization_id", orgId).maybeSingle();
  if (!record) notFound();
  const [events, versions, jobs, integration, { plan }] = await Promise.all([
    db.from("distribution_events").select("*, profiles(full_name, email)").eq("distribution_record_id", recordId).order("created_at", { ascending: false }).limit(100),
    db.from("app_versions").select("id, version, build_number").eq("application_id", record.application_id).order("created_at", { ascending: false }),
    db.from("processing_jobs").select("id").eq("distribution_record_id", recordId).in("status", ["queued", "running"]),
    db.from("apple_integrations").select("status").eq("organization_id", orgId).maybeSingle(),
    orgPlan(orgId),
  ]);
  const working = must(jobs).length > 0;
  const manage = can(member, "distribution.manage") && !org.suspended_at;
  const connected = integration.data?.status === "connected";
  const open = ["draft", "ready_for_submission", "failed"].includes(record.status) && !record.apple_build_upload_id && !working;
  const status = DISTRIBUTION[record.status];
  const list = must(versions).map((v) => ({ id: v.id, label: `${v.version} (${v.build_number})` }));

  return (
    <>
      <AutoRefresh active={working} />
      <PageHeader
        title={<span className="flex flex-wrap items-center gap-3">{record.applications.name}<StatusBadge {...status} /></span>}
        description={`${METHOD[record.method]} release${record.app_versions ? ` of ${record.app_versions.version} (${record.app_versions.build_number})` : ""}`}
        action={manage && open && !record.apple_confirmed_at && (
          <ConfirmButton variant="outline" method="DELETE" action={`/api/orgs/${orgId}/distribution/${recordId}`} title="Delete this release?" description="The build itself stays in the application’s versions." confirm="Delete release" success="Release deleted" redirectTo={`/org/${orgId}/distribution`}>Delete</ConfirmButton>
        )}
      />
      <div className="space-y-6">
        <Card><CardBody><ReleaseTrack status={record.status} /></CardBody></Card>
        {record.error_message && <Alert tone="bad" title={record.status === "rejected" ? "Rejected by Apple" : "This release needs attention"}>{record.error_message}</Alert>}
        <NextStep>{nextStep()}</NextStep>
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader title="Details" />
            <CardBody className="space-y-6">
              <Facts items={[
                ["Application", <Link key="a" className="underline underline-offset-4" href={`/org/${orgId}/apps/${record.application_id}`}>{record.applications.name}</Link>],
                ["Bundle identifier", record.applications.bundle_identifier],
                ["Delivered to Apple", formatDate(record.delivered_at, true)], ["Last confirmed by Apple", formatDate(record.apple_confirmed_at, true)],
                ["Apple’s status", record.apple_state && <code key="s" className="font-mono text-xs">{record.apple_state}</code>], ["Released", formatDate(record.release_date)],
                ...(record.method === "custom_app" && !manage ? [["Receiving organization", record.recipient_name], ["Their Organization ID", record.recipient_abm_id]] as [string, ReactNode][] : []),
              ]} />
              {manage ? <div className="border-t pt-5"><ReleaseDetailsForm orgId={orgId} record={record} /></div> : record.notes && <p className="whitespace-pre-wrap border-t pt-5 text-sm">{record.notes}</p>}
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="History" />
            <ol className="divide-y">{must(events).map((e) => (
              <li key={e.id} className="px-4 py-3 text-sm sm:px-5">
                <p className="font-medium">{e.message ?? DISTRIBUTION[e.to_status].label}</p>
                <p className="mt-0.5 text-xs text-muted">{DISTRIBUTION[e.to_status].label} · {e.source === "user" && e.profiles ? e.profiles.full_name || e.profiles.email : SOURCE[e.source]} · {formatDate(e.created_at, true)}</p>
              </li>
            ))}</ol>
          </Card>
        </div>
      </div>
    </>
  );

  /** Says who has to act now. Steps Apple reserves for a person are explained, not imitated. */
  function nextStep(): { title: string; body: ReactNode } {
    if (record!.status === "uploaded" || record!.status === "validating") return { title: "We are checking the build", body: <p>This usually takes less than a minute. The page updates by itself.</p> };
    if (working) return { title: "Delivering the build to Apple", body: <p>We are sending the build to your App Store Connect account. The page updates by itself.</p> };
    switch (record!.status) {
      case "submitted": case "in_review": return { title: "Waiting for Apple", body: <p>Apple is handling this release. We check for changes regularly and will notify you. Review times are set by Apple.</p> };
      case "approved": return { title: "Approved by Apple", body: <p>If you chose manual release, open the version in App Store Connect and release it there. This page changes to Available when Apple reports it.</p> };
      case "available": return { title: "Available", body: record!.method === "custom_app"
        ? <p>{record!.recipient_name} can now get the app in Apple Business Manager under Apps and Books, then assign it to people or devices with their device management service. That part happens in their account.</p>
        : <p>Apple reports this version as available through {METHOD[record!.method]}.</p> };
      case "rejected": return { title: "Read Apple’s feedback", body: <p>Open the version in App Store Connect to see the reason and reply to App Review. If you need a new build, increase the build number, upload it and create a new release.</p> };
    }
    if (record!.delivered_at) return { title: "Finish the submission in App Store Connect", body: (
      <>
        <p>The build is in your account. Apple requires a person on your team to complete these steps:</p>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>Wait for the build to finish processing.</li>
          {record!.method === "testflight" ? <><li>Answer the export compliance question.</li><li>Add the build to a tester group and submit it for beta review.</li></> : <>
            {record!.method === "custom_app" && <li>Under Pricing and Availability, choose private distribution and add {record!.recipient_name ?? "the receiving organization"}{record!.recipient_abm_id && ` (${record!.recipient_abm_id})`}.</li>}
            <li>Complete the listing and export compliance, and select this build.</li><li>Submit the version for review.</li></>}
        </ol>
        <p className="mt-2">We pick up the new status on the next sync.</p>
      </>
    ) };
    return { title: record!.app_versions ? "Deliver the build" : "Add a build", body: (
      <div className="space-y-5">
        {record!.app_versions && (connected
          ? <><p>Sends this signed build, unchanged, to your organization’s App Store Connect account. An app record with the same bundle identifier must already exist there.</p>
              {manage && <ActionButton action={`/api/orgs/${orgId}/distribution/${recordId}/deliver`} success="Delivery started">Deliver to App Store Connect</ActionButton>}</>
          : <><p>Connect your organization’s App Store Connect account to deliver from here. You can also upload the same build with Xcode or Transporter; once the account is connected, we find it by version and build number.</p>
              <Button asChild variant="outline"><Link href={`/org/${orgId}/integrations`}>Open integrations</Link></Button></>)}
        {manage && open && (
          <details open={!record!.app_versions}>
            <summary className="text-foreground underline underline-offset-4">{record!.app_versions ? "Use a different build" : "Choose or upload a build"}</summary>
            <div className="mt-4 space-y-5">
              {list.length > 0 && <AttachBuildForm orgId={orgId} recordId={recordId} versions={list} current={record!.app_version_id} />}
              {can(member, "apps.upload") && <Uploader orgId={orgId} recordId={recordId} maxBytes={Math.min(plan.max_upload_bytes, env().MAX_IPA_SIZE_MB * 1048576)} />}
            </div>
          </details>
        )}
      </div>
    ) };
  }
}

function NextStep({ children: { title, body } }: { children: { title: string; body: ReactNode } }) {
  return <Card><CardHeader title={title} description="Next step" /><CardBody className="text-sm text-muted">{body}</CardBody></Card>;
}
