"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ApiForm, Field } from "@/components/app/api-form";
import { Input, Select, Textarea } from "@/components/ui/input";

type App = { id: string; name: string; versions: { id: string; label: string }[] };
const METHODS = {
  app_store: "Available to anyone on the App Store after App Review.",
  custom_app: "Available only to organizations you name, through Apple Business Manager, after App Review.",
  testflight: "Available to testers you invite. External testers need Beta App Review.",
};

export function ReleaseForm({ orgId, apps, initialApp }: { orgId: string; apps: App[]; initialApp?: string }) {
  const router = useRouter();
  const [appId, setAppId] = useState(apps.some((a) => a.id === initialApp) ? initialApp! : apps[0].id);
  const [method, setMethod] = useState<keyof typeof METHODS>("app_store");
  const versions = apps.find((a) => a.id === appId)?.versions ?? [];
  return (
    <ApiForm<{ id: string }> action={`/api/orgs/${orgId}/distribution`} submit="Create release" success="Release created"
      body={(data) => ({ ...Object.fromEntries(data), app_version_id: data.get("app_version_id") || null })}
      onSuccess={({ id }) => router.push(`/org/${orgId}/distribution/${id}`)}>
      <Field label="Application" name="application_id"><Select value={appId} onChange={(e) => setAppId(e.target.value)}>{apps.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select></Field>
      <Field label="Build" name="app_version_id" hint="Leave empty to save a draft and add the build later.">
        <Select key={appId} defaultValue={versions[0]?.id ?? ""}><option value="">No build yet</option>{versions.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}</Select>
      </Field>
      <Field label="Distribution method" name="method" hint={METHODS[method]}>
        <Select value={method} onChange={(e) => setMethod(e.target.value as typeof method)}><option value="app_store">App Store</option><option value="custom_app">Custom App (Apple Business Manager)</option><option value="testflight">TestFlight</option></Select>
      </Field>
      {method === "custom_app" && <RecipientFields />}
      <Field label="Notes" name="notes" hint="Optional. Visible to your team only."><Textarea /></Field>
    </ApiForm>
  );
}

const RecipientFields = ({ name = "", abmId = "" }: { name?: string; abmId?: string }) => (
  <>
    <Field label="Receiving organization" name="recipient_name"><Input defaultValue={name} /></Field>
    <Field label="Their Apple Business Manager Organization ID" name="recipient_abm_id" hint="Optional here. You will need it in App Store Connect."><Input defaultValue={abmId} /></Field>
  </>
);

export const AttachBuildForm = ({ orgId, recordId, versions, current }: { orgId: string; recordId: string; versions: { id: string; label: string }[]; current: string | null }) => (
  <ApiForm action={`/api/orgs/${orgId}/distribution/${recordId}`} method="PATCH" submit="Attach build" success="Build attached">
    <Field label="Validated build" name="app_version_id"><Select defaultValue={current ?? versions[0].id}>{versions.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}</Select></Field>
  </ApiForm>
);

export const ReleaseDetailsForm = ({ orgId, record }: { orgId: string; record: { id: string; method: string; notes: string | null; recipient_name: string | null; recipient_abm_id: string | null } }) => (
  <ApiForm action={`/api/orgs/${orgId}/distribution/${record.id}`} method="PATCH" submit="Save details" success="Release saved">
    {record.method === "custom_app" && <RecipientFields name={record.recipient_name ?? ""} abmId={record.recipient_abm_id ?? ""} />}
    <Field label="Notes" name="notes"><Textarea defaultValue={record.notes ?? ""} /></Field>
  </ApiForm>
);
