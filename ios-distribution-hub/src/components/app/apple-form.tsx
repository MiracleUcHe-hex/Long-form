"use client";

import { ApiForm, Field } from "@/components/app/api-form";
import { Input } from "@/components/ui/input";

export function AppleConnectForm({ orgId, reconnect, teamId }: { orgId: string; reconnect: boolean; teamId: string | null }) {
  return (
    <ApiForm action={`/api/orgs/${orgId}/integrations/apple`} method="PUT" submit={reconnect ? "Replace key" : "Connect"} success="App Store Connect connected"
      body={async (data) => {
        const file = data.get("private_key");
        return { ...Object.fromEntries(data), key_id: String(data.get("key_id")).toUpperCase(), team_id: String(data.get("team_id")).toUpperCase(), private_key: file instanceof File && file.size < 5000 ? await file.text() : "" };
      }}>
      <Field label="Issuer ID" name="issuer_id" hint="Shown above the list of keys."><Input autoComplete="off" spellCheck={false} className="font-mono" /></Field>
      <Field label="Key ID" name="key_id"><Input autoComplete="off" spellCheck={false} className="font-mono" /></Field>
      <Field label="Private key" name="private_key" hint="The AuthKey .p8 file. It is encrypted and cannot be viewed again."><Input type="file" accept=".p8" className="py-1.5 file:mr-3 file:rounded file:border-0 file:bg-raised file:px-2.5 file:py-1 file:text-foreground" /></Field>
      <Field label="Team ID" name="team_id" hint="Recommended. We then refuse to deliver builds signed by any other team."><Input defaultValue={teamId ?? ""} autoComplete="off" spellCheck={false} className="font-mono" /></Field>
    </ApiForm>
  );
}
