import { useMemo, useState } from "react";
import { useMutate, useTable } from "../data/queries";
import { money } from "../lib/format";
import { Badge, Button, Empty, PageHead, Section, Stat } from "../ui/primitives";
import { Icon } from "../ui/Icon";
import { useToast } from "../ui/Toast";
import { Category } from "../data/types";

export function Catalog() {
  const notify = useToast();
  const products = useTable("products", { order: { column: "name" } });
  const recipes = useTable("recipes", { order: { column: "name" } });
  const mutate = useMutate("products");
  const [busy, setBusy] = useState(false);

  const groups = useMemo(() => {
    const map = new Map<string, NonNullable<typeof products.data>>();
    for (const p of products.data ?? []) map.set(p.category, [...(map.get(p.category) ?? []), p]);
    return [...map.entries()];
  }, [products.data]);

  const toggle = async (id: string, active: boolean) => {
    try {
      await mutate.update(id, { active: !active });
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not update", "error");
    }
  };

  const sync = async () => {
    const have = new Set((products.data ?? []).map((p) => p.name));
    const missing = (recipes.data ?? [])
      .filter((r) => r.category !== "Base" || !/milk base/i.test(r.name))
      .filter((r) => !have.has(r.name));
    if (!missing.length) {
      notify("Catalog already matches your recipes", "success");
      return;
    }
    setBusy(true);
    try {
      await mutate.insert(
        missing.map((r) => ({ name: r.name, category: r.category, active: true })) as never,
      );
      notify(`${missing.length} products added`, "success");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not sync", "error");
    } finally {
      setBusy(false);
    }
  };

  const activeCount = (products.data ?? []).filter((p) => p.active !== false).length;

  return (
    <div className="stack stack--lg">
      <PageHead
        eyebrow="Sales"
        title="Product catalog"
        sub="What clients can order from the portal. Hiding a product keeps its history."
        actions={
          <Button size="sm" variant="secondary" icon="download" loading={busy} onClick={() => void sync()}>
            Sync recipes
          </Button>
        }
      />

      <div className="grid grid--2 md:grid--3">
        <Stat label="Visible" value={activeCount} sub="In the portal" tone="accent" />
        <Stat label="Hidden" value={(products.data?.length ?? 0) - activeCount} sub="Kept in history" />
        <Stat label="Default price" value={`${money(47)} / ${money(57)}`} sub="Sorbet / Gelato" />
      </div>

      {!groups.length ? (
        <div className="card">
          <Empty icon="grid" title="Catalog is empty" text="Sync your recipes to create products automatically." />
        </div>
      ) : (
        groups.map(([category, list]) => (
          <Section key={category} title={category}>
            <div className="list">
              {list.map((p) => {
                const active = p.active !== false;
                return (
                  <div key={p.id} className="list__item">
                    <span className={`avatar${active ? "" : " avatar--terra"}`}>
                      <Icon name="grid" size={16} />
                    </span>
                    <div className="list__main">
                      <span className="list__title">{p.name}</span>
                      <span className="list__sub">{category}</span>
                    </div>
                    <div className="list__end">
                      <Badge tone={active ? "green" : "neutral"} dot>
                        {active ? "visible" : "hidden"}
                      </Badge>
                      <Button size="sm" variant="quiet" onClick={() => void toggle(p.id, active)}>
                        {active ? "Hide" : "Show"}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </Section>
        ))
      )}

      <p className="field__hint">
        Categories drive the default price per bin: {(["Sorbet", "Gelato", "Base"] as Category[]).join(" · ")}.
      </p>
    </div>
  );
}
