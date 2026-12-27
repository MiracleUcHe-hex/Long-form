import { Table, Td, Th } from "@/components/ui/table";
import type { Tables } from "@/lib/database.types";
import { formatDate } from "@/lib/utils";

type Row = Tables<"audit_logs"> & { profiles: { full_name: string; email: string } | null; organizations?: { name: string } | null };

const describe = (action: string) => {
  const text = action.replace(/^admin\./, "").replace(/[._]/g, " ");
  return text[0].toUpperCase() + text.slice(1);
};
const detail = (metadata: Tables<"audit_logs">["metadata"]) =>
  metadata && typeof metadata === "object" && !Array.isArray(metadata)
    ? Object.entries(metadata).filter(([key, v]) => v !== null && v !== "" && key !== "before" && typeof v !== "object").map(([k, v]) => `${k.replace(/_/g, " ")}: ${v}`).join(", ")
    : "";

export function AuditTable({ rows, showOrg }: { rows: Row[]; showOrg?: boolean }) {
  return (
    <Table>
      <thead><tr><Th>When</Th><Th>Who</Th><Th>What</Th>{showOrg && <Th>Organization</Th>}{showOrg && <Th>IP address</Th>}</tr></thead>
      <tbody>{rows.map((row) => (
        <tr key={row.id}>
          <Td className="whitespace-nowrap text-muted">{formatDate(row.created_at, true)}</Td>
          <Td>{row.profiles ? row.profiles.full_name || row.profiles.email : <span className="text-muted">System</span>}{row.is_admin_action && !showOrg && <span className="block text-xs text-muted">Platform administrator</span>}</Td>
          <Td className="min-w-56"><span className="block">{describe(row.action)}</span><span className="block break-words text-xs text-muted">{detail(row.metadata)}</span></Td>
          {showOrg && <Td className="text-muted">{row.organizations?.name ?? "–"}</Td>}
          {showOrg && <Td className="font-mono text-xs text-muted">{row.ip_address ?? "–"}</Td>}
        </tr>
      ))}</tbody>
    </Table>
  );
}
