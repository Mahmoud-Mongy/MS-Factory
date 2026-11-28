import { useMemo } from "react";
import { useRouter } from "../app/router";
import { useAuth } from "../app/auth";
import { useTable } from "../data/queries";
import { balances, lowMaterials, stockByProduct } from "../data/selectors";
import { dayKey, fmtTime, money, num, relDay } from "../lib/format";
import { Badge, Banner, Button, Empty, Stat, Tile } from "../ui/primitives";
import { Icon } from "../ui/Icon";

export function Summary() {
  const { navigate } = useRouter();
  const { isAdmin, user } = useAuth();

  const stockMoves = useTable("stock_moves", { order: { column: "created_at", ascending: false } });
  const materialMoves = useTable("material_moves", { order: { column: "created_at", ascending: false } });
  const materials = useTable("materials", { order: { column: "name" } });
  const invoices = useTable("invoices", { order: { column: "created_at", ascending: false } });
  const payments = useTable("payments");
  const orders = useTable("orders", { order: { column: "created_at", ascending: false } });
  const batches = useTable("batches", { order: { column: "start_time", ascending: false } });
  const schedule = useTable("schedule");

  const today = dayKey(Date.now());

  const stock = useMemo(() => stockByProduct(stockMoves.data), [stockMoves.data]);
  const binsInStock = useMemo(() => [...stock.values()].reduce((a, b) => a + b, 0), [stock]);
  const low = useMemo(() => lowMaterials(materials.data ?? [], materialMoves.data ?? []), [materials.data, materialMoves.data]);
  const open = useMemo(() => balances(invoices.data ?? [], payments.data ?? []), [invoices.data, payments.data]);
  const owed = useMemo(() => open.reduce((a, b) => a + b.owed, 0), [open]);
  const pending = useMemo(() => (orders.data ?? []).filter((o) => o.status === "pending"), [orders.data]);
  const todaySchedule = useMemo(() => (schedule.data ?? []).filter((s) => s.day === today && s.qty > 0), [schedule.data, today]);
  const todayBatches = useMemo(
    () => (batches.data ?? []).filter((b) => dayKey(b.start_time) === today),
    [batches.data, today],
  );
  const binsToday = useMemo(
    () =>
      (stockMoves.data ?? [])
        .filter((m) => m.reason === "production" && dayKey(m.created_at) === today)
        .reduce((a, m) => a + Number(m.delta), 0),
    [stockMoves.data, today],
  );
  const scheduledBins = todaySchedule.reduce((a, s) => a + s.qty, 0);

  const activity = useMemo(() => {
    const rows = [
      ...(stockMoves.data ?? []).slice(0, 6).map((m) => ({
        id: `s-${m.id}`,
        at: m.created_at,
        title: m.product,
        sub: `${m.reason}${m.client ? ` · ${m.client}` : ""}${m.batch_num ? ` · ${m.batch_num}` : ""}`,
        delta: Number(m.delta),
        unit: "bins",
      })),
      ...(materialMoves.data ?? []).slice(0, 6).map((m) => ({
        id: `m-${m.id}`,
        at: m.created_at,
        title: m.material,
        sub: `${m.reason}${m.supplier ? ` · ${m.supplier}` : ""}`,
        delta: Number(m.delta),
        unit: m.unit ?? "",
      })),
    ];
    return rows.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()).slice(0, 6);
  }, [stockMoves.data, materialMoves.data]);

  const loading = stockMoves.isLoading || materials.isLoading;

  return (
    <div className="stack stack--lg">
      <section className="hero">
        <div className="hero__eyebrow">{new Date().toLocaleDateString("en-CA", { weekday: "long", month: "long", day: "numeric" })}</div>
        <div className="row row--between" style={{ alignItems: "flex-end", gap: 16 }}>
          <div>
            <h1>Good to see you, {user?.name?.split(" ")[0] || "team"}.</h1>
            <p style={{ color: "#b9d3c4", marginTop: 6 }}>
              {todayBatches.length
                ? `${todayBatches.length} batch${todayBatches.length > 1 ? "es" : ""} run today · ${num(binsToday)} bins packed`
                : "No batches run yet today."}
            </p>
          </div>
          <Button variant="secondary" icon="flask" onClick={() => navigate("/production")}>
            Start production
          </Button>
        </div>

        <div className="hero__stats">
          <div>
            <span>Bins today</span>
            <strong className="num">{num(binsToday)}</strong>
          </div>
          <div>
            <span>Scheduled</span>
            <strong className="num">{num(scheduledBins)}</strong>
          </div>
          <div>
            <span>In stock</span>
            <strong className="num">{num(binsInStock)}</strong>
          </div>
          <div>
            <span>Batches</span>
            <strong className="num">{todayBatches.length}</strong>
          </div>
        </div>
      </section>

      {low.length > 0 && (
        <Banner tone="danger">
          <strong>{low.length} raw material{low.length > 1 ? "s" : ""} at or below par:</strong>{" "}
          {low.slice(0, 4).map((m) => m.name).join(", ")}
          {low.length > 4 ? "…" : ""}
          <div style={{ marginTop: 8 }}>
            <Button size="sm" variant="warn" onClick={() => navigate("/materials/reorder")}>
              Open reorder sheet
            </Button>
          </div>
        </Banner>
      )}

      <div className="grid grid--2 md:grid--3 lg:grid--3">
        <Stat label="Pending orders" value={pending.length} sub={pending.length ? "Waiting to be invoiced" : "All caught up"} tone={pending.length ? "warn" : undefined} />
        <Stat label="Outstanding" value={money(owed)} sub={`${open.filter((b) => b.owed > 0).length} client balances`} />
        <Stat label="In stock" value={`${num(binsInStock)} bins`} sub="Finished product" className="stat--wide" />
      </div>

      <section>
        <div className="section-head">
          <h2>Today's schedule</h2>
          <button type="button" className="section-head__link" onClick={() => navigate("/schedule")}>
            Full week
          </button>
        </div>
        {todaySchedule.length ? (
          <div className="list">
            {todaySchedule.map((row) => (
              <div key={row.id} className="list__item">
                <span className="avatar">
                  <Icon name="flask" size={18} />
                </span>
                <div className="list__main">
                  <span className="list__title">{row.recipe_name}</span>
                  <span className="list__sub">
                    {row.qty} bin{row.qty > 1 ? "s" : ""} planned
                  </span>
                </div>
                <div className="list__end">
                  <Button size="sm" variant="quiet" onClick={() => navigate("/production")}>
                    Start
                  </Button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="card">
            <Empty icon="calendar" title="Nothing scheduled today" text="Add recipes to the weekly schedule to see them here." action={<Button size="sm" variant="secondary" onClick={() => navigate("/schedule")}>Open schedule</Button>} />
          </div>
        )}
      </section>

      <div className="grid lg:grid--2">
        <section>
          <div className="section-head">
            <h2>Recent activity</h2>
            <button type="button" className="section-head__link" onClick={() => navigate("/audit")}>
              Audit log
            </button>
          </div>
          {loading ? (
            <div className="card stack stack--sm">
              <div className="skel" style={{ width: "70%" }} />
              <div className="skel" style={{ width: "50%" }} />
              <div className="skel" style={{ width: "60%" }} />
            </div>
          ) : activity.length ? (
            <div className="list">
              {activity.map((a) => (
                <div key={a.id} className="list__item">
                  <span className={`avatar${a.delta < 0 ? " avatar--terra" : ""}`}>
                    <Icon name={a.delta < 0 ? "arrowDown" : "arrowUp"} size={16} />
                  </span>
                  <div className="list__main">
                    <span className="list__title">{a.title}</span>
                    <span className="list__sub">{a.sub}</span>
                  </div>
                  <div className="list__end" style={{ flexDirection: "column", alignItems: "flex-end", gap: 2 }}>
                    <span className="num" style={{ fontWeight: 700 }}>
                      {a.delta > 0 ? "+" : ""}
                      {num(a.delta)} {a.unit}
                    </span>
                    <span className="list__sub">{fmtTime(a.at)}</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="card">
              <Empty icon="file" title="No movements yet" text="Production, receiving and shipments will appear here." />
            </div>
          )}
        </section>

        <section>
          <div className="section-head">
            <h2>Jump to</h2>
          </div>
          <div className="grid grid--2">
            <Tile icon="flask" title="New batch" sub="Weigh, churn, label" onClick={() => navigate("/production")} />
            <Tile icon="box" title="Finished stock" sub="Bins on hand · ship" tone="blue" onClick={() => navigate("/inventory")} />
            <Tile icon="leaf" title="Raw materials" sub="Levels · receiving" onClick={() => navigate("/materials")} />
            <Tile icon="clock" title="Time clock" sub="Clock in / out" tone="amber" onClick={() => navigate("/timeclock")} />
            {isAdmin && (
              <>
                <Tile icon="receipt" title="Invoices" sub="Bill a client" tone="plum" onClick={() => navigate("/invoices")} />
                <Tile icon="users" title="Clients" sub="Ledger & prices" onClick={() => navigate("/clients")} />
              </>
            )}
          </div>
          {open.some((b) => b.owed > 0) && (
            <div className="card" style={{ marginTop: 12 }}>
              <div className="row row--between" style={{ marginBottom: 6 }}>
                <strong>Open balances</strong>
                <Badge tone="terra">{money(owed)}</Badge>
              </div>
              {open
                .filter((b) => b.owed > 0)
                .slice(0, 4)
                .map((b) => (
                  <div key={b.client} className="kv">
                    <span className="kv__k">{b.client}</span>
                    <span className="kv__v num">{money(b.owed)}</span>
                  </div>
                ))}
              <div className="list__sub" style={{ marginTop: 6 }}>
                Oldest invoice {relDay(new Date(Date.now() - Math.max(...open.map((b) => b.oldestDays)) * 86_400_000))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
