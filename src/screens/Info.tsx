import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../app/auth";
import { useRouter } from "../app/router";
import { useTable, useMutate } from "../data/queries";
import type { Business } from "../data/types";
import { env } from "../lib/env";
import { fmtDate } from "../lib/format";
import { Badge, Button, Field, Input, KV, PageHead, Section, Textarea } from "../ui/primitives";
import { Sheet, useConfirm } from "../ui/Sheet";
import { Icon } from "../ui/Icon";
import { useToast } from "../ui/Toast";
import { resetDemo } from "../data/demo";
import { supabaseUrlLabel } from "../lib/host";

const EMPTY: Partial<Business> = {
  name: "",
  address: "",
  phone: "",
  email: "",
  pay_etransfer: "",
  pay_bank: "",
  pay_cheque: "",
  pay_note: "",
  pay_card_on: false,
  geo_on: false,
  geo_radius_m: 250,
};

export function Info() {
  const { isAdmin, user, role, signOut } = useAuth();
  const { navigate } = useRouter();
  const notify = useToast();
  const confirm = useConfirm();

  const business = useTable("business", { eq: { id: 1 } });
  const employees = useTable("employees", { order: { column: "emp_id" } });
  const admins = useTable("admins");
  const bills = useTable("business");
  const data = business.data?.[0];

  const [draft, setDraft] = useState<Partial<Business> | null>(null);
  const [saving, setSaving] = useState(false);
  const update = useMutate("business");

  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme ?? "light");

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("msf.theme", theme);
  }, [theme]);

  const edit = (patch?: Partial<Business>) => setDraft({ ...(data ?? EMPTY), ...patch });

  const save = async () => {
    if (!draft) return;
    setSaving(true);
    try {
      const patch: Partial<Business> = {
        name: draft.name?.trim() || "Malak & Sons",
        address: draft.address ?? "",
        phone: draft.phone ?? "",
        email: draft.email ?? "",
        pay_etransfer: draft.pay_etransfer ?? "",
        pay_bank: draft.pay_bank ?? "",
        pay_cheque: draft.pay_cheque ?? "",
        pay_note: draft.pay_note ?? "",
        pay_card_on: !!draft.pay_card_on,
        geo_on: !!draft.geo_on,
        geo_radius_m: Number(draft.geo_radius_m) || 250,
      };
      if (data?.id != null) await update.update(data.id, patch);
      else await update.insert({ ...patch, geo_lat: null, geo_lng: null });
      setDraft(null);
      notify("Business info saved", "success");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not save", "error");
    } finally {
      setSaving(false);
    }
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      notify("This device has no location support", "error");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setDraft((d) => (d ? { ...d, geo_lat: pos.coords.latitude, geo_lng: pos.coords.longitude } : d));
        notify("Location captured — save to apply", "success");
      },
      () => notify("Location permission denied", "error"),
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  const team = useMemo(() => employees.data ?? [], [employees.data]);

  return (
    <div className="stack stack--lg">
      <PageHead
        eyebrow="Company"
        title="Business info"
        sub="One record drives every invoice, portal page and time-clock check."
        actions={
          isAdmin && (
            <Button variant="primary" icon="edit" onClick={() => edit()}>
              Edit
            </Button>
          )
        }
      />

      <div className="grid lg:cols-main">
        <div className="stack">
          <div className="card card--pad-lg">
            <div className="row" style={{ gap: 14, alignItems: "flex-start" }}>
              <img src="/logo.jpg" alt="" width={56} height={56} style={{ borderRadius: 14 }} />
              <div className="stack stack--sm" style={{ flex: 1, minWidth: 0 }}>
                <h2 style={{ fontSize: 22 }}>{data?.name || "Malak & Sons"}</h2>
                <div className="muted" style={{ fontSize: 13.5 }}>
                  {data?.address || "Add the production address"}
                </div>
                <div className="chips">
                  <Badge tone="green" dot>
                    Production
                  </Badge>
                  <Badge tone="blue">Gelato · Sorbet · Base</Badge>
                </div>
              </div>
            </div>

            <hr className="divider" />

            <div className="grid md:grid--2" style={{ gap: 4 }}>
              <KV k="Phone" v={data?.phone ? <a href={`tel:${data.phone}`}>{data.phone}</a> : "—"} />
              <KV k="Email" v={data?.email ? <a href={`mailto:${data.email}`}>{data.email}</a> : "—"} />
              <KV k="Currency" v="CAD · $ per bin" />
              <KV k="Bin size" v="5 L" />
            </div>
          </div>

          <Section
            title="How clients pay"
            action={
              isAdmin && (
                <button type="button" className="section-head__link" onClick={() => edit()}>
                  Edit
                </button>
              )
            }
          >
            <div className="card stack" style={{ gap: 6 }}>
              <KV k="E-transfer" v={data?.pay_etransfer || "—"} />
              <KV k="Bank" v={data?.pay_bank || "—"} />
              <KV k="Cheque" v={data?.pay_cheque || "—"} />
              <KV k="Card payments" v={data?.pay_card_on ? <Badge tone="green">Enabled</Badge> : <Badge>Off</Badge>} />
              {data?.pay_note && (
                <div className="banner banner--info" style={{ marginTop: 8 }}>
                  <Icon name="info" size={18} />
                  <div>{data.pay_note}</div>
                </div>
              )}
            </div>
          </Section>

          <Section title="Team">
            <div className="list">
              {team.length ? (
                team.map((e) => (
                  <div key={e.id} className="list__item">
                    <span className="avatar">{e.name.slice(0, 2).toUpperCase()}</span>
                    <div className="list__main">
                      <span className="list__title">{e.name}</span>
                      <span className="list__sub">Employee #{e.emp_id}</span>
                    </div>
                  </div>
                ))
              ) : (
                <div className="list__item">
                  <span className="list__sub">No employees yet.</span>
                </div>
              )}
            </div>
            {isAdmin && (
              <div className="row" style={{ marginTop: 10 }}>
                <Button size="sm" variant="secondary" icon="users" onClick={() => navigate("/admin/employees")}>
                  Manage team
                </Button>
                <span className="list__sub">{admins.data?.length ?? 0} owner account(s)</span>
              </div>
            )}
          </Section>
        </div>

        <div className="stack">
          <div className="card">
            <div className="row row--between">
              <strong>Time-clock geofence</strong>
              <Badge tone={data?.geo_on ? "green" : "neutral"} dot>
                {data?.geo_on ? "On" : "Off"}
              </Badge>
            </div>
            <p className="list__sub" style={{ marginTop: 4 }}>
              Clock-ins are checked against the factory location within {data?.geo_radius_m ?? 250} m.
            </p>
            {data?.geo_lat != null && data?.geo_lng != null ? (
              <div className="mono" style={{ marginTop: 8, fontSize: 12.5, color: "var(--ink-2)" }}>
                {data.geo_lat.toFixed(5)}, {data.geo_lng.toFixed(5)}
              </div>
            ) : (
              <div className="list__sub" style={{ marginTop: 8 }}>
                No coordinates stored yet.
              </div>
            )}
            {isAdmin && (
              <Button size="sm" variant="secondary" icon="scale" style={{ marginTop: 10 }} onClick={() => edit()}>
                Adjust
              </Button>
            )}
          </div>

          <div className="card">
            <div className="row row--between">
              <strong>Appearance</strong>
              <div className="segmented">
                <button type="button" className="segmented__item" aria-pressed={theme === "light"} onClick={() => setTheme("light")}>
                  Light
                </button>
                <button type="button" className="segmented__item" aria-pressed={theme === "dark"} onClick={() => setTheme("dark")}>
                  Dark
                </button>
              </div>
            </div>
            <p className="list__sub" style={{ marginTop: 8 }}>
              Preference is stored on this device.
            </p>
          </div>

          <div className="card stack stack--sm">
            <strong>This workspace</strong>
            <KV k="Signed in as" v={user?.email ?? "—"} />
            <KV k="Access level" v={<span style={{ textTransform: "capitalize" }}>{role}</span>} />
            <KV k="Database" v={<span className="mono" style={{ fontSize: 12 }}>{supabaseUrlLabel(env.supabaseUrl)}</span>} />
            <KV k="Data source" v={env.demo ? <Badge tone="amber">Demo data</Badge> : <Badge tone="green">Live</Badge>} />
            <KV k="Build" v={<span className="mono">{__BUILD_ID__}</span>} />
            {env.demo && (
              <Button
                size="sm"
                variant="secondary"
                icon="alert"
                onClick={async () => {
                  if (await confirm({ title: "Reset demo data?", message: "Every change you made in demo mode is discarded.", confirmLabel: "Reset", danger: true })) {
                    resetDemo();
                    location.reload();
                  }
                }}
              >
                Reset demo data
              </Button>
            )}
            <Button size="sm" variant="secondary" icon="logout" onClick={() => void signOut()}>
              Sign out
            </Button>
          </div>

          {bills.data?.[0]?.geo_on && (
            <div className="card">
              <strong>Last saved</strong>
              <div className="list__sub" style={{ marginTop: 4 }}>
                {fmtDate(bills.dataUpdatedAt ?? Date.now())}
              </div>
            </div>
          )}
        </div>
      </div>

      <Sheet
        open={!!draft}
        title="Business info"
        onClose={() => setDraft(null)}
        footer={
          <>
            <Button variant="secondary" block onClick={() => setDraft(null)}>
              Cancel
            </Button>
            <Button variant="primary" block loading={saving} onClick={() => void save()}>
              Save
            </Button>
          </>
        }
      >
        {draft && (
          <>
            <Field label="Business name">
              <Input value={draft.name ?? ""} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </Field>
            <Field label="Address">
              <Textarea value={draft.address ?? ""} onChange={(e) => setDraft({ ...draft, address: e.target.value })} />
            </Field>
            <div className="grid grid--2">
              <Field label="Phone">
                <Input value={draft.phone ?? ""} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} />
              </Field>
              <Field label="Email">
                <Input type="email" value={draft.email ?? ""} onChange={(e) => setDraft({ ...draft, email: e.target.value })} />
              </Field>
            </div>
            <hr className="divider" />
            <Field label="E-transfer address">
              <Input value={draft.pay_etransfer ?? ""} onChange={(e) => setDraft({ ...draft, pay_etransfer: e.target.value })} />
            </Field>
            <Field label="Bank details">
              <Input value={draft.pay_bank ?? ""} onChange={(e) => setDraft({ ...draft, pay_bank: e.target.value })} />
            </Field>
            <Field label="Cheque payable to">
              <Input value={draft.pay_cheque ?? ""} onChange={(e) => setDraft({ ...draft, pay_cheque: e.target.value })} />
            </Field>
            <Field label="Payment note" hint="Shown on every invoice.">
              <Textarea value={draft.pay_note ?? ""} onChange={(e) => setDraft({ ...draft, pay_note: e.target.value })} />
            </Field>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={!!draft.pay_card_on}
                onChange={(e) => setDraft({ ...draft, pay_card_on: e.target.checked })}
              />
              Card payments are enabled
            </label>
            <hr className="divider" />
            <label className="checkbox">
              <input type="checkbox" checked={!!draft.geo_on} onChange={(e) => setDraft({ ...draft, geo_on: e.target.checked })} />
              Enforce the geofence on the time clock
            </label>
            <div className="grid grid--2">
              <Field label="Radius (m)">
                <Input
                  type="number"
                  value={draft.geo_radius_m ?? 250}
                  onChange={(e) => setDraft({ ...draft, geo_radius_m: Number(e.target.value) })}
                />
              </Field>
              <Field label="Coordinates" hint="Latitude, longitude">
                <Button variant="secondary" onClick={useMyLocation}>
                  Use this device
                </Button>
              </Field>
            </div>
            {draft.geo_lat != null && draft.geo_lng != null && (
              <div className="mono muted" style={{ fontSize: 12 }}>
                {draft.geo_lat.toFixed(5)}, {draft.geo_lng.toFixed(5)}
              </div>
            )}
          </>
        )}
      </Sheet>
    </div>
  );
}
