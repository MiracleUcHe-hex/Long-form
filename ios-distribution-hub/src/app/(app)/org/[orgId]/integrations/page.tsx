import { Check, Minus } from "lucide-react";
import { ActionButton, ConfirmButton } from "@/components/app/action-button";
import { AppleConnectForm } from "@/components/app/apple-form";
import { AutoRefresh } from "@/components/app/auto-refresh";
import { Facts, PageHeader } from "@/components/app/page";
import { StatusBadge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Alert } from "@/components/ui/feedback";
import { can } from "@/lib/permissions";
import { requireOrg } from "@/lib/session";
import { INTEGRATION } from "@/lib/status";
import { formatDate } from "@/lib/utils";

const CAPABILITIES = [["apps", "Read apps and versions"], ["builds", "Read builds and TestFlight status"], ["users", "Read users (not needed)"]] as const;

export default async function Integrations({ params }: PageProps<"/org/[orgId]/integrations">) {
  const { orgId } = await params;
  const { db, member, org } = await requireOrg(orgId);
  const [{ data: apple }, { data: sync }] = await Promise.all([
    db.from("apple_integrations").select("*").eq("organization_id", orgId).maybeSingle(),
    db.from("processing_jobs").select("id").eq("organization_id", orgId).eq("type", "apple_sync").in("status", ["queued", "running"]).limit(1),
  ]);
  const status = apple?.status ?? "disconnected";
  const connected = status !== "disconnected";
  const manage = can(member, "integrations.manage") && !org.suspended_at;
  const syncing = Boolean(sync?.length);
  const granted = (apple?.capabilities ?? {}) as Record<string, boolean>;
  return (
    <>
      <AutoRefresh active={syncing} />
      <PageHeader title="Integrations" description="Connect accounts your organization owns. What you can do depends on your own agreements and roles with Apple." />
      <div className="space-y-6">
        <Card>
          <CardHeader title="App Store Connect" description="Delivers builds to your account and reads their review status."
            action={<StatusBadge {...INTEGRATION[status]} />} />
          <CardBody className="space-y-6">
            {apple?.last_error && <Alert tone="bad" title="The last check failed">{apple.last_error}</Alert>}
            {connected && apple && (
              <>
                <Facts items={[
                  ["Organization", org.name], ["Team ID", apple.team_id ?? "Not provided"], ["Issuer ID", <code key="i" className="font-mono text-xs">{apple.issuer_id}</code>], ["Key ID", <code key="k" className="font-mono text-xs">{apple.key_id}</code>],
                  ["Apps visible to this key", apple.app_count], ["Last synchronization", syncing ? "Running now…" : formatDate(apple.last_synced_at, true)],
                ]} />
                <div>
                  <h3 className="text-xs text-muted">What Apple lets this key do</h3>
                  <ul className="mt-2 space-y-1.5 text-sm">{CAPABILITIES.map(([key, label]) => (
                    <li key={key} className="flex items-center gap-2">{granted[key] ? <Check aria-label="Allowed" className="size-4 text-ok" /> : <Minus aria-label="Not allowed" className="size-4 text-subtle" />}{label}</li>
                  ))}</ul>
                  <p className="mt-2 text-sm text-muted">Delivering builds also needs the App Manager, Developer or Admin role. Apple confirms that only when a build is sent.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <ActionButton action={`/api/orgs/${orgId}/integrations/apple/sync`} success="Sync started" disabled={syncing || Boolean(org.suspended_at)}>{syncing ? "Syncing…" : "Sync now"}</ActionButton>
                  {manage && <ConfirmButton variant="outline" method="DELETE" action={`/api/orgs/${orgId}/integrations/apple`} title="Disconnect App Store Connect?" description="The stored key is deleted and statuses stop updating. Also revoke the key in App Store Connect if you no longer need it." confirm="Disconnect" success="Disconnected">Disconnect</ConfirmButton>}
                </div>
              </>
            )}
            {manage && (
              <details open={!connected} className="group">
                <summary className={connected ? "text-sm underline underline-offset-4" : "hidden"}>Replace the API key</summary>
                <div className="grid gap-8 group-open:mt-4 md:grid-cols-2">
                  <AppleConnectForm orgId={orgId} reconnect={connected} teamId={apple?.team_id ?? null} />
                  <div className="text-sm text-muted">
                    <h3 className="font-medium text-foreground">Where to find these</h3>
                    <ol className="mt-3 list-decimal space-y-2 pl-5">
                      <li>Sign in to App Store Connect as the Account Holder or an Admin.</li>
                      <li>Open Users and Access, then Integrations, then App Store Connect API.</li>
                      <li>Create a team key with the App Manager role.</li>
                      <li>Copy the issuer ID and key ID, and download the .p8 file. Apple offers that download only once.</li>
                    </ol>
                    <p className="mt-4">Use a key from your own organization. Sharing keys between organizations breaks Apple’s agreement.</p>
                  </div>
                </div>
              </details>
            )}
            {!manage && !connected && <Alert>Ask an owner to connect your organization’s account.</Alert>}
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Apple Business Manager" description="For Custom Apps made available to specific organizations." action={<StatusBadge label="Done by hand" tone="neutral" />} />
          <CardBody className="text-sm text-muted">
            <p>Apple offers no interface for other services to assign Custom Apps, so there is nothing to connect. Create a Custom App release and we list the steps, including where the receiving organization’s ID goes. Approval still shows up here through App Store Connect.</p>
          </CardBody>
        </Card>
      </div>
    </>
  );
}
