import { useMemo } from "react";
import { useRouter } from "../app/router";
import { useAuth } from "../app/auth";
import { useTable } from "../data/queries";
import { balances, lowMaterials, stockByProduct } from "../data/selectors";
import { dayKey, money, num } from "../lib/format";
import { Button, Stat, Tile } from "../ui/primitives";
import { Icon } from "../ui/Icon";

export function Dashboard() {
  const { navigate } = useRouter();
  const { isAdmin, user, signOut } = useAuth();

  const materialMoves = useTable("material_moves");
  const materials = useTable("materials");
  const stockMoves = useTable("stock_moves");
  const invoices = useTable("invoices");
  const payments = useTable("payments");
  const orders = useTable("orders");
  const schedule = useTable("schedule");

  const today = dayKey(Date.now());
  const low = useMemo(() => lowMaterials(materials.data ?? [], materialMoves.data ?? []), [materials.data, materialMoves.data]);
  const pending = useMemo(() => (orders.data ?? []).filter((o) => o.status === "pending"), [orders.data]);
  const open = useMemo(() => balances(invoices.data ?? [], payments.data ?? []), [invoices.data, payments.data]);
  const owed = open.reduce((a, b) => a + b.owed, 0);
  const overdue = open.filter((b) => b.owed > 0 && b.oldestDays > 30).length;
  const inStock = useMemo(() => [...stockByProduct(stockMoves.data).values()].reduce((a, b) => a + b, 0), [stockMoves.data]);
  const todayPlan = useMemo(() => (schedule.data ?? []).filter((s) => s.day === today && s.qty > 0), [schedule.data, today]);
  const planBins = todayPlan.reduce((a, s) => a + s.qty, 0);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  return (
    <div className="stack stack--lg">
      <section className="hero">
        <div className="hero__eyebrow">
          {new Date().toLocaleDateString("en-CA", { weekday: "long", month: "long", day: "numeric" })}
        </div>
        <h1>
          {greeting}, {user?.name?.split(" ")[0] || "team"}.
        </h1>
        <p style={{ color: "#b9d3c4", marginTop: 6 }}>
          {todayPlan.length ? `Today: ${planBins} bins to make` : "Nothing scheduled today"} · {num(inStock)} bins in stock
        </p>
        <div className="hero__stats">
          <div>
            <span>To produce</span>
            <strong className="num">{planBins}</strong>
          </div>
          <div>
            <span>Pending orders</span>
            <strong className="num">{pending.length}</strong>
          </div>
          <div>
            <span>Owed</span>
            <strong className="num">{money(owed)}</strong>
          </div>
          <div>
            <span>In stock</span>
            <strong className="num">{num(inStock)}</strong>
          </div>
        </div>
      </section>

      {(low.length > 0 || pending.length > 0 || overdue > 0) && (
        <div className="stack stack--sm">
          {low.length > 0 && (
            <button type="button" className="alertcard alertcard--warn" onClick={() => navigate("/materials/reorder")}>
              <span className="alertcard__icon">
                <Icon name="alert" size={18} />
              </span>
              <span className="alertcard__main">
                <span className="alertcard__title">Low stock: {low.length} raw material{low.length > 1 ? "s" : ""}</span>
                <span className="alertcard__sub">{low.slice(0, 3).map((m) => m.name).join(", ")}{low.length > 3 ? "…" : ""}</span>
              </span>
              <Icon name="chevronRight" size={16} className="alertcard__chev" />
            </button>
          )}
          {pending.length > 0 && (
            <button type="button" className="alertcard" onClick={() => navigate("/orders")}>
              <span className="alertcard__icon">
                <Icon name="download" size={18} />
              </span>
              <span className="alertcard__main">
                <span className="alertcard__title">{pending.length} order{pending.length > 1 ? "s" : ""} waiting to be invoiced</span>
                <span className="alertcard__sub">From the client portal · review and bill</span>
              </span>
              <Icon name="chevronRight" size={16} className="alertcard__chev" />
            </button>
          )}
          {overdue > 0 && (
            <button type="button" className="alertcard alertcard--terra" onClick={() => navigate("/balances")}>
              <span className="alertcard__icon">
                <Icon name="wallet" size={18} />
              </span>
              <span className="alertcard__main">
                <span className="alertcard__title">{overdue} client balance{overdue > 1 ? "s" : ""} over 30 days</span>
                <span className="alertcard__sub">{money(owed)} outstanding in total</span>
              </span>
              <Icon name="chevronRight" size={16} className="alertcard__chev" />
            </button>
          )}
        </div>
      )}

      <section>
        <div className="section-head">
          <h2>Do next</h2>
          <button type="button" className="section-head__link" onClick={() => navigate("/summary")}>
            Full summary
          </button>
        </div>
        <div className="grid grid--2 md:grid--3 lg:grid--4">
          <Tile icon="flask" title="Start production" sub="Pick a recipe, weigh step by step" onClick={() => navigate("/production")} />
          <Tile icon="clock" tone="blue" title="Time clock" sub="Clock in, out, breaks & lunch" onClick={() => navigate("/timeclock")} />
          <Tile icon="calendar" tone="amber" title="Today's plan" sub={todayPlan.length ? `${planBins} bins scheduled` : "Nothing scheduled"} onClick={() => navigate("/schedule")} />
          <Tile icon="box" tone="terra" title="Ship stock" sub={`${num(inStock)} bins on hand`} onClick={() => navigate("/inventory")} />
          <Tile icon="leaf" title="Raw materials" sub={low.length ? `${low.length} below par` : "Stock levels & deliveries"} onClick={() => navigate("/materials")} />
          <Tile icon="truck" tone="blue" title="Supplies" sub="Move packs to the floor" onClick={() => navigate("/supplies")} />
          {isAdmin && <Tile icon="receipt" tone="terra" title="New invoice" sub="Bill a client, ship the bins" onClick={() => navigate("/invoices/new")} />}
          {isAdmin && (
            <Tile
              icon="users"
              tone="plum"
              title="Clients & orders"
              sub={pending.length ? `${pending.length} pending order${pending.length > 1 ? "s" : ""}` : "Portal, prices, balances"}
              onClick={() => navigate("/clients")}
            />
          )}
        </div>
      </section>

      <div className="grid grid--2">
        <Stat label="In stock" value={`${num(inStock)} bins`} sub="Finished product" />
        <Stat label="Outstanding" value={money(owed)} sub={`${open.filter((b) => b.owed > 0).length} open balances`} />
      </div>

      <section>
        <div className="section-head">
          <h2>Today's plan</h2>
          <button type="button" className="section-head__link" onClick={() => navigate("/schedule")}>
            Full week
          </button>
        </div>
        {todayPlan.length ? (
          <div className="list">
            {todayPlan.map((row) => (
              <div key={row.id} className="list__item">
                <span className="avatar">
                  <Icon name="flask" size={18} />
                </span>
                <div className="list__main">
                  <span className="list__title">{row.recipe_name}</span>
                  <span className="list__sub">{row.qty} bins planned</span>
                </div>
                <Button size="sm" variant="ghost" onClick={() => navigate("/production")}>
                  Start
                </Button>
              </div>
            ))}
          </div>
        ) : (
          <div className="card card--pad">
            <div className="row row--between">
              <span className="muted">Nothing on the plan for today.</span>
              <Button size="sm" variant="secondary" onClick={() => navigate("/schedule")}>
                Plan a batch
              </Button>
            </div>
          </div>
        )}
      </section>

      <div className="grid grid--2">
        <Button variant="quiet" icon="file" onClick={() => navigate("/audit")}>
          Audit log
        </Button>
        <Button variant="quiet" icon="chart" onClick={() => navigate("/reports")}>
          Reports
        </Button>
        <Button variant="quiet" icon="qr" onClick={() => navigate("/inventory/lookup")}>
          Batch lookup
        </Button>
        <Button variant="quiet" icon="settings" onClick={() => isAdmin ? navigate("/admin") : navigate("/info")}>
          {isAdmin ? "Admin" : "Business info"}
        </Button>
      </div>

      <div className="row row--between" style={{ padding: "0 2px" }}>
        <span className="muted" style={{ fontSize: 12.5 }}>
          Signed in as {user?.email || user?.name}{isAdmin ? " · admin" : ""}
        </span>
        <button type="button" className="section-head__link" onClick={() => void signOut()}>
          Sign out
        </button>
      </div>
    </div>
  );
}
