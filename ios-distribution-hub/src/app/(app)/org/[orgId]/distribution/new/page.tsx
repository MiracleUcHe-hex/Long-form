import Link from "next/link";
import { PageHeader } from "@/components/app/page";
import { ReleaseForm } from "@/components/app/release-forms";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { Alert, EmptyState } from "@/components/ui/feedback";
import { must } from "@/lib/errors";
import { can } from "@/lib/permissions";
import { requireOrg } from "@/lib/session";

export default async function NewRelease({ params, searchParams }: PageProps<"/org/[orgId]/distribution/new">) {
  const { orgId } = await params;
  const { app } = await searchParams;
  const { db, member } = await requireOrg(orgId);
  const apps = must(await db.from("applications").select("id, name, app_versions!app_versions_application_fkey(id, version, build_number, created_at)").eq("organization_id", orgId).order("name"));
  return (
    <>
      <PageHeader title="Create a release" />
      {!can(member, "distribution.manage") ? <Alert>Ask an owner for the “Manage releases” permission to create releases.</Alert> : (
        <Card className="max-w-xl">
          {apps.length === 0 ? <EmptyState title="Upload a build first" action={<Button asChild><Link href={`/org/${orgId}/uploads`}>Upload build</Link></Button>}>Releases are made from applications, and an application is created when its first build passes validation.</EmptyState> : (
            <CardBody><ReleaseForm orgId={orgId} initialApp={typeof app === "string" ? app : undefined} apps={apps.map((a) => ({
              id: a.id, name: a.name,
              versions: a.app_versions.sort((x, y) => y.created_at.localeCompare(x.created_at)).map((v) => ({ id: v.id, label: `${v.version} (${v.build_number})` })),
            }))} /></CardBody>
          )}
        </Card>
      )}
    </>
  );
}
