import { ActionButton } from "@/components/app/action-button";
import { DeleteDocument, DocumentUpload, OrgForm } from "@/components/app/org-forms";
import { PageHeader } from "@/components/app/page";
import { StatusBadge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Alert } from "@/components/ui/feedback";
import { requireOrg } from "@/lib/session";
import { VERIFICATION } from "@/lib/status";
import { formatBytes, formatDate } from "@/lib/utils";

export default async function SettingsPage({ params }: PageProps<"/org/[orgId]/settings">) {
  const { orgId } = await params;
  const { db, org, member } = await requireOrg(orgId);
  const owner = member.role === "owner" && !org.suspended_at;
  const { data: documents } = await db.from("organization_documents").select("*").eq("organization_id", orgId).order("created_at");
  const missing = [
    !org.legal_name && "legal name", !org.country && "country", !org.registration_number && "registration number", !documents?.length && "a registration document",
  ].filter(Boolean);
  const requestable = org.verification_status === "unverified" || org.verification_status === "rejected";
  return (
    <>
      <PageHeader title="Settings" />
      <div className="space-y-6">
        <Card>
          <CardHeader title="Organization profile" description={owner ? undefined : "Only owners can edit this."} />
          <CardBody><OrgForm key={org.updated_at} org={org} readOnly={!owner} /></CardBody>
        </Card>
        {member.role === "owner" && (
          <Card>
            <CardHeader title="Verification" description="Our team reviews your registration details by hand." action={<StatusBadge {...VERIFICATION[org.verification_status]} />} />
            <CardBody className="space-y-5 text-sm">
              {org.verification_status === "rejected" && org.verification_note && <Alert tone="bad" title="What to correct">{org.verification_note}</Alert>}
              {org.verification_status === "verified" && <p className="text-muted">Verified on {formatDate(org.verified_at)}. Changing your legal name, country, registration number or D-U-N-S number requires a new review.</p>}
              <ul className="divide-y rounded-md border">
                {documents?.length ? documents.map((doc) => (
                  <li key={doc.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                    <a href={`/api/orgs/${orgId}/documents/${doc.id}`} className="min-w-0 truncate underline underline-offset-4">{doc.file_name}</a>
                    <span className="flex items-center gap-2 whitespace-nowrap text-muted">{formatBytes(doc.size_bytes)}{owner && org.verification_status !== "pending" && <DeleteDocument orgId={orgId} id={doc.id} />}</span>
                  </li>
                )) : <li className="px-4 py-3 text-muted">No documents yet. Add a certificate of incorporation or similar.</li>}
              </ul>
              {owner && (
                <div className="flex flex-wrap items-center gap-3">
                  {org.verification_status !== "pending" && <DocumentUpload orgId={orgId} />}
                  {requestable && <ActionButton size="sm" action={`/api/orgs/${orgId}/verification`} success="Verification requested" disabled={missing.length > 0}>Request verification</ActionButton>}
                  {requestable && missing.length > 0 && <p className="text-muted">Still needed: {missing.join(", ")}.</p>}
                </div>
              )}
            </CardBody>
          </Card>
        )}
      </div>
    </>
  );
}
