import { useState, type ReactNode } from "react";
import { useAuth } from "./auth";
import { titleFor } from "./nav";
import { NAV, TABS } from "./nav";
import { useRouter } from "./router";
import { Icon } from "../ui/Icon";
import { Sheet } from "../ui/Sheet";
import { Button } from "../ui/primitives";
import { useTable } from "../data/queries";

const pendingCount = (orders: { status: string }[] | undefined) =>
  (orders ?? []).filter((o) => o.status === "pending").length;

export function Shell({ children }: { children: ReactNode }) {
  const { path, navigate, canBack, back } = useRouter();
  const { isAdmin, user, role, signOut } = useAuth();
  const [more, setMore] = useState(false);
  const orders = useTable("orders", { order: { column: "created_at", ascending: false } });
  const pending = role === "admin" ? pendingCount(orders.data) : 0;

  const { title, eyebrow } = titleFor(path);
  const visible = (adminOnly?: boolean) => !adminOnly || isAdmin;
  const tabs = TABS.filter((t) => visible(t.adminOnly));
  const isRoot = path === "/" || path === "/client";

  const sidebar = (
    <aside className="sidebar">
      <div className="sb-brand">
        <img src="/logo.jpg" alt="" />
        <div>
          <div className="sb-brand__name">Malak &amp; Sons</div>
          <div className="sb-brand__sub">Production</div>
        </div>
      </div>
      <nav className="sb-nav">
        {NAV.map((section) => {
          const items = section.items.filter((i) => visible(i.adminOnly));
          if (!items.length) return null;
          return (
            <div key={section.title}>
              <div className="sb-sec">{section.title}</div>
              {items.map((item) => (
                <button
                  key={item.to}
                  type="button"
                  className="sb-item"
                  aria-current={path === item.to ? "page" : undefined}
                  onClick={() => navigate(item.to)}
                >
                  <Icon name={item.icon} />
                  {item.label}
                  {item.to === "/orders" && pending > 0 && <span className="sb-badge">{pending}</span>}
                </button>
              ))}
            </div>
          );
        })}
      </nav>
      <div className="sb-foot">
        <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis" }}>{user?.email}</span>
        <button type="button" className="sb-item" style={{ padding: 4, color: "#cfe3d6" }} onClick={() => void signOut()} aria-label="Sign out">
          <Icon name="logout" size={17} />
        </button>
      </div>
    </aside>
  );

  const tabbar =
    role === "client" ? null : (
      <nav className="tabbar" aria-label="Main">
        {tabs.map((t) => (
          <button
            key={t.to}
            type="button"
            className="tabbar__item"
            aria-current={path === t.to ? "page" : undefined}
            onClick={() => navigate(t.to)}
          >
            <Icon name={t.icon} />
            <span>{t.label}</span>
          </button>
        ))}
        <button type="button" className="tabbar__item" onClick={() => setMore(true)} aria-label="More">
          <Icon name="grid" />
          <span>More</span>
        </button>
      </nav>
    );

  return (
    <div className="shell">
      {sidebar}
      <div className="main">
        <header className="topbar">
          {canBack && !isRoot ? (
            <button type="button" className="iconbtn iconbtn--ghost" onClick={back} aria-label="Back">
              <Icon name="back" />
            </button>
          ) : (
            <img src="/logo.jpg" alt="" width={32} height={32} style={{ borderRadius: 9 }} />
          )}
          <div className="topbar__title">
            {eyebrow && <span className="topbar__eyebrow">{eyebrow}</span>}
            <span className="topbar__h">{title}</span>
          </div>
          <button type="button" className="iconbtn iconbtn--ghost" onClick={() => setMore(true)} aria-label="Menu">
            <Icon name="grid" />
          </button>
        </header>

        <main className="page">{children}</main>
        {tabbar}
      </div>

      <Sheet
        open={more}
        title="Go to"
        onClose={() => setMore(false)}
        footer={
          <Button
            variant="secondary"
            block
            icon="logout"
            onClick={() => {
              setMore(false);
              void signOut();
            }}
          >
            Sign out
          </Button>
        }
      >
        {NAV.map((section) => {
          const items = section.items.filter((i) => visible(i.adminOnly));
          if (!items.length) return null;
          return (
            <div key={section.title} className="stack stack--sm">
              <div className="field__label">{section.title}</div>
              <div className="grid grid--2">
                {items.map((item) => (
                  <button
                    key={item.to}
                    type="button"
                    className="list__item"
                    style={{ border: "1px solid var(--line)", borderRadius: "var(--r-md)" }}
                    onClick={() => {
                      setMore(false);
                      navigate(item.to);
                    }}
                  >
                    <Icon name={item.icon} size={18} />
                    <span className="list__title" style={{ flex: 1 }}>
                      {item.label}
                    </span>
                    {item.to === "/orders" && pending > 0 && <span className="badge badge--terra">{pending}</span>}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
        <div className="field__hint" style={{ textAlign: "center" }}>
          {user?.email} · {role}
        </div>
      </Sheet>
    </div>
  );
}
