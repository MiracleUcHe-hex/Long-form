"use client";

import { Copy, Trash2, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { ApiForm, Field } from "@/components/app/api-form";
import { ActionButton } from "@/components/app/action-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { api } from "@/lib/client-api";
import type { Tables } from "@/lib/database.types";
import { PERMISSIONS, type Permission } from "@/lib/permissions";

export function CreateOrgForm({ email }: { email: string }) {
  const router = useRouter();
  return (
    <ApiForm<{ id: string }> action="/api/orgs" submit="Create organization" success="Organization created" onSuccess={({ id }) => router.push(`/org/${id}`)}>
      <Field label="Organization name" name="name"><Input autoComplete="organization" /></Field>
      <Field label="Website" name="website" hint="Optional."><Input type="url" placeholder="https://example.com" /></Field>
      <Field label="Contact email" name="contact_email" hint="Used for billing and support."><Input type="email" defaultValue={email} /></Field>
    </ApiForm>
  );
}

export function OrgForm({ org, readOnly }: { org: Tables<"organizations">; readOnly: boolean }) {
  return (
    <fieldset disabled={readOnly}>
      <ApiForm action={`/api/orgs/${org.id}`} method="PATCH" submit="Save changes" success="Organization saved">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Organization name" name="name"><Input defaultValue={org.name} /></Field>
          <Field label="Website" name="website"><Input type="url" defaultValue={org.website ?? ""} /></Field>
          <Field label="Contact email" name="contact_email"><Input type="email" defaultValue={org.contact_email ?? ""} /></Field>
          <Field label="Legal name" name="legal_name" hint="As registered."><Input defaultValue={org.legal_name ?? ""} /></Field>
          <Field label="Country" name="country" hint="Two-letter code, such as NG."><Input defaultValue={org.country ?? ""} maxLength={2} /></Field>
          <Field label="Registration number" name="registration_number"><Input defaultValue={org.registration_number ?? ""} /></Field>
          <Field label="D-U-N-S number" name="duns_number" hint="Optional. Apple uses it to identify organizations."><Input defaultValue={org.duns_number ?? ""} inputMode="numeric" /></Field>
        </div>
        <Field label="Description" name="description"><Textarea defaultValue={org.description ?? ""} /></Field>
      </ApiForm>
    </fieldset>
  );
}

export function DocumentUpload({ orgId }: { orgId: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  async function send(file: File | undefined) {
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) return void toast.error("Documents can be up to 4 MB.");
    const body = new FormData();
    body.set("file", file);
    setBusy(true);
    try {
      await api(`/api/orgs/${orgId}/documents`, "POST", body);
      toast.success("Document added");
      router.refresh();
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }
  return (
    <>
      <input ref={input} type="file" className="sr-only" tabIndex={-1} aria-label="Choose a document" accept=".pdf,.png,.jpg,.jpeg" onChange={(e) => send(e.target.files?.[0])} />
      <Button variant="outline" size="sm" disabled={busy} onClick={() => input.current?.click()}><Upload /> {busy ? "Adding…" : "Add document"}</Button>
    </>
  );
}

export function AcceptInvitation({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <Button size="sm" disabled={busy} onClick={async () => {
      setBusy(true);
      try {
        const { organization_id } = await api<{ organization_id: string }>(`/api/invitations/${id}/accept`, "POST");
        router.push(`/org/${organization_id}`);
        router.refresh();
      } catch (error) {
        toast.error((error as Error).message);
        setBusy(false);
      }
    }}>Join</Button>
  );
}

const accessBody = (data: FormData) => ({ ...Object.fromEntries(data), permissions: data.getAll("permissions") });

function AccessFields({ role, permissions, grantable, canMakeOwner }: { role: string; permissions: Permission[]; grantable: Permission[]; canMakeOwner: boolean }) {
  const [current, setCurrent] = useState(role);
  return (
    <>
      <Field label="Role" name="role">
        <Select value={current} onChange={(e) => setCurrent(e.target.value)}>
          <option value="member">Member</option>
          {(canMakeOwner || role === "owner") && <option value="owner">Owner (full access)</option>}
        </Select>
      </Field>
      {current === "member" && (
        <fieldset className="space-y-2.5">
          <legend className="mb-2 text-sm font-medium">Permissions</legend>
          <p className="text-sm text-muted">Every member can see applications and releases.</p>
          {PERMISSIONS.map((p) => (
            <Label key={p.value} className="flex gap-3 font-normal has-disabled:opacity-50">
              <input type="checkbox" name="permissions" value={p.value} defaultChecked={permissions.includes(p.value)} disabled={!grantable.includes(p.value)} className="mt-0.5 size-4 accent-foreground" />
              <span><span className="block font-medium">{p.label}</span><span className="text-muted">{p.description}</span></span>
            </Label>
          ))}
        </fieldset>
      )}
    </>
  );
}

type Grant = { grantable: Permission[]; canMakeOwner: boolean };

export function InviteButton({ orgId, ...grant }: { orgId: string } & Grant) {
  const [open, setOpen] = useState(false);
  const [link, setLink] = useState<string | null>(null);
  return (
    <Dialog open={open} onOpenChange={(next) => { setOpen(next); if (!next) setLink(null); }}>
      <DialogTrigger asChild><Button>Invite member</Button></DialogTrigger>
      {link ? (
        <DialogContent title="Invitation ready" description="Send this link yourself. It works only for the invited email address and expires in 7 days.">
          <CopyLink link={link} />
        </DialogContent>
      ) : (
        <DialogContent title="Invite a team member">
          <ApiForm<{ id: string }> action={`/api/orgs/${orgId}/invitations`} submit="Create invitation" body={accessBody} onSuccess={({ id }) => setLink(`${window.location.origin}/invitations/${id}`)}>
            <Field label="Email" name="email"><Input type="email" autoCapitalize="none" /></Field>
            <AccessFields role="member" permissions={["apps.upload", "apps.download"].filter((p) => grant.grantable.includes(p as Permission)) as Permission[]} {...grant} />
          </ApiForm>
        </DialogContent>
      )}
    </Dialog>
  );
}

function CopyLink({ link }: { link: string }) {
  return (
    <div className="flex gap-2">
      <Input readOnly value={link} aria-label="Invitation link" onFocus={(e) => e.target.select()} className="font-mono text-xs" />
      <Button variant="outline" onClick={() => navigator.clipboard.writeText(link).then(() => toast.success("Link copied"), () => toast.error("Select the link and copy it manually."))}><Copy /> Copy</Button>
    </div>
  );
}

export function CopyInviteButton({ id }: { id: string }) {
  return (
    <Dialog>
      <DialogTrigger asChild><Button size="sm" variant="outline">Get link</Button></DialogTrigger>
      <DialogContent title="Invitation link" description="It works only for the invited email address.">
        <CopyLink link={typeof window === "undefined" ? "" : `${window.location.origin}/invitations/${id}`} />
      </DialogContent>
    </Dialog>
  );
}

export function EditMemberButton({ orgId, member, ...grant }: { orgId: string; member: { id: string; name: string; role: string; permissions: Permission[] } } & Grant) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm" variant="outline">Edit access</Button></DialogTrigger>
      <DialogContent title={`Access for ${member.name}`}>
        <ApiForm action={`/api/orgs/${orgId}/members/${member.id}`} method="PATCH" submit="Save access" success="Access updated" body={accessBody} onSuccess={() => setOpen(false)}>
          <AccessFields role={member.role} permissions={member.permissions} {...grant} />
        </ApiForm>
      </DialogContent>
    </Dialog>
  );
}

export const DeleteDocument = ({ orgId, id }: { orgId: string; id: string }) => (
  <ActionButton size="icon" variant="ghost" action={`/api/orgs/${orgId}/documents/${id}`} method="DELETE" success="Document removed"><Trash2 /><span className="sr-only">Remove document</span></ActionButton>
);
