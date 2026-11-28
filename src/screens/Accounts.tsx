import { useMemo, useState } from "react";
import { useData } from "../erp/store";
import { money } from "../erp/format";
import { Badge, Empty, PageHead, Section, Stat } from "../ui/primitives";
import { SearchInput } from "../ui/primitives";

const TYPE_LABEL: Record<string, string> = {
  asset: "Assets",
  liability: "Liabilities",
  equity: "Equity",
  income: "Income",
  expense: "Expenses",
};

const TYPE_ORDER = ["asset", "liability", "equity", "income", "expense"];

export function Accounts() {
  const b = useData();
  const [q, setQ] = useState("");

  const groups = useMemo(() => {
    const term = q.trim().toLowerCase();
    return TYPE_ORDER.map((type) => ({
      type,
      rows: b.accounts
        .filter((a) => a.type === type)
        .filter((a) => !term || a.code.includes(term) || a.name.toLowerCase().includes(term) || a.name_ar.toLowerCase().includes(term))
        .sort((a, z) => a.code.localeCompare(z.code)),
    })).filter((g) => g.rows.length > 0);
  }, [b.accounts, q]);

  const posted = b.journal.reduce((s, j) => s + j.lines.reduce((x, l) => x + l.debit, 0), 0);

  return (
    <div className="stack stack--lg">
      <PageHead eyebrow="Books" title="Chart of accounts" sub="The accounts your invoices, payments and work orders post to." />

      <div className="grid grid--auto">
        <Stat label="Accounts" value={String(b.accounts.length)} />
        <Stat label="Groups" value={String(b.accounts.filter((a) => a.is_group).length)} />
        <Stat label="Journal entries" value={String(b.journal.length)} />
        <Stat label="Posted value" value={money(posted)} tone="accent" />
      </div>

      <SearchInput value={q} onChange={setQ} placeholder="Search code or name…" />

      {groups.length === 0 && <Empty icon="file" title="No accounts match" />}

      {groups.map((g) => (
        <Section key={g.type} title={TYPE_LABEL[g.type] ?? g.type}>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Name</th>
                  <th>Type</th>
                </tr>
              </thead>
              <tbody>
                {g.rows.map((a) => (
                  <tr key={a.id}>
                    <td className="mono" data-label="Code">{a.code}</td>
                    <td data-label="Name" style={{ paddingInlineStart: a.parent_id ? 26 : undefined }}>
                      {a.name_ar || a.name} {a.is_group && <Badge tone="neutral">group</Badge>}
                    </td>
                    <td data-label="Type">{a.type}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      ))}
    </div>
  );
}
