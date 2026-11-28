import { useAuth } from "../app/auth";
import { useData, useErp } from "../erp/store";
import { money } from "../erp/format";
import { Badge, Empty, KV, PageHead, Section, Stat } from "../ui/primitives";
import { Icon } from "../ui/Icon";

export function Settings() {
  const { data, companyId, reload, refreshing } = useErp();
  const { user, role, signOut } = useAuth();
  useData();

  if (!data) return <Empty icon="settings" title="Nothing loaded yet" />;
  const s = data.settings;

  return (
    <div className="stack stack--lg">
      <PageHead
        eyebrow="Company"
        title="Settings"
        sub="Read-only view of what this workspace is configured with."
        actions={
          <button type="button" className="btn btn--secondary btn--sm" onClick={() => void reload()} disabled={refreshing}>
            <Icon name="chart" size={16} /> {refreshing ? "Refreshing…" : "Refresh"}
          </button>
        }
      />

      <div className="grid grid--auto">
        <Stat label="Company" value={s.company_name ?? "—"} sub={`ID ${companyId}`} />
        <Stat label="Currency" value={s.currency ?? "EGP"} sub={`VAT ${s.vat_rate ?? "0"}%`} />
        <Stat label="Costing" value={(s.costing_method ?? "fifo").toUpperCase()} sub="Stock valuation" />
        <Stat label="Signed in as" value={role} sub={user?.email} />
      </div>

      <div className="grid grid--2">
        <Section title="Company profile">
          <div className="card card--pad-lg sum">
            <KV k="App name" v={s.app_name ?? "MS-Factory"} />
            <KV k="Company" v={s.company_name ?? "—"} />
            <KV k="VAT enabled" v={s.vat_enabled === "1" ? "Yes" : "No"} />
            <KV k="VAT rate" v={`${s.vat_rate ?? "0"}%`} />
            <KV k="Invoice terms" v={`${s.invoice_terms_days ?? "0"} days`} />
            <KV k="Fiscal year start" v={s.fiscal_year_start ?? "01-01"} />
            {s.invoice_footer && <KV k="Invoice footer" v={s.invoice_footer} />}
          </div>
        </Section>

        <Section title="Warehouses">
          <div className="list">
            {data.warehouses.map((w) => (
              <div className="list__item" key={w.id}>
                <span className="list__main">
                  <span className="list__title">
                    {w.name} <Badge tone="neutral">{w.code}</Badge>
                    {w.kind && <Badge tone="amber">{w.kind}</Badge>}
                  </span>
                  <span className="list__sub">
                    {data.stock.filter((r) => r.warehouse_id === w.id).length} stock rows ·{" "}
                    {money(data.stock.filter((r) => r.warehouse_id === w.id).reduce((sum, r) => sum + r.value, 0))}
                  </span>
                </span>
              </div>
            ))}
          </div>
        </Section>
      </div>

      <div className="grid grid--2">
        <Section title="Units of measure">
          <div className="list">
            {data.units.map((u) => (
              <div className="list__item" key={u.id}>
                <span className="list__main">
                  <span className="list__title">
                    {u.name_ar || u.name} <Badge tone="neutral">{u.code}</Badge>
                  </span>
                </span>
              </div>
            ))}
          </div>
        </Section>

        <Section title="Team">
          <div className="list">
            {data.team.length === 0 && <Empty icon="users" title="No team members listed" text="Memberships are held in the memberships table." />}
            {data.team.map((m, index) => (
              <div className="list__item" key={m.id ?? index}>
                <span className="list__main">
                  <span className="list__title">{m.full_name ?? m.email ?? m.username ?? "Member"}</span>
                  <span className="list__sub">{m.role ?? "member"}</span>
                </span>
              </div>
            ))}
          </div>
        </Section>
      </div>

      <Section title="Session">
        <div className="card card--pad-lg sum">
          <KV k="Email" v={user?.email ?? "—"} />
          <KV k="Role" v={role} />
          <KV k="Fiscal periods" v={data.periods.map((p) => `${p.year}-${String(p.month).padStart(2, "0")} (${p.status})`).join(", ") || "—"} />
          <div style={{ marginTop: 12 }}>
            <button type="button" className="btn btn--secondary btn--sm" onClick={() => void signOut()}>
              <Icon name="logout" size={16} /> Sign out
            </button>
          </div>
        </div>
      </Section>
    </div>
  );
}
