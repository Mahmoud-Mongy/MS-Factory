import { useMemo, useState } from "react";
import { useRouter } from "../app/router";
import { useTable } from "../data/queries";
import { stockByProduct } from "../data/selectors";
import { dayKey, fmtDate, num } from "../lib/format";
import { Badge, Chips, Empty, PageHead, SearchInput } from "../ui/primitives";
import { Icon } from "../ui/Icon";
import type { Category } from "../data/types";

type Filter = "All" | Category;

export function Production() {
  const { navigate } = useRouter();
  const [filter, setFilter] = useState<Filter>("All");
  const [query, setQuery] = useState("");

  const recipes = useTable("recipes", { order: { column: "name" } });
  const stockMoves = useTable("stock_moves");
  const batches = useTable("batches", { order: { column: "start_time", ascending: false } });
  const schedule = useTable("schedule");

  const stock = useMemo(() => stockByProduct(stockMoves.data), [stockMoves.data]);
  const today = dayKey(Date.now());

  const plannedFor = (name: string) =>
    (schedule.data ?? []).filter((s) => s.recipe_name === name && s.day >= today).reduce((a, s) => a + s.qty, 0);

  const lastFor = (name: string) => {
    const row = (batches.data ?? []).find((b) => b.recipe_name === name);
    return row ? fmtDate(row.start_time) : null;
  };

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (recipes.data ?? []).filter(
      (r) => (filter === "All" || r.category === filter) && (!q || r.name.toLowerCase().includes(q)),
    );
  }, [filter, query, recipes.data]);

  const groups: { cat: Category; rows: typeof rows }[] = (["Base", "Gelato", "Sorbet"] as Category[])
    .map((cat) => ({ cat, rows: rows.filter((r) => r.category === cat) }))
    .filter((g) => g.rows.length > 0);

  return (
    <div className="stack stack--lg">
      <PageHead
        eyebrow="Operations"
        title="Production"
        sub="Pick a recipe, scale the batch, then weigh every step on the floor."
      />

      <div className="stack stack--sm">
        <SearchInput value={query} onChange={setQuery} placeholder="Find a recipe…" />
        <Chips<Filter>
          value={filter}
          onChange={setFilter}
          options={[
            { value: "All", label: "All" },
            { value: "Base", label: "Base" },
            { value: "Gelato", label: "Gelato" },
            { value: "Sorbet", label: "Sorbet" },
          ]}
        />
      </div>

      {recipes.isLoading ? (
        <div className="card stack stack--sm">
          <div className="skel" style={{ width: "60%" }} />
          <div className="skel" style={{ width: "40%" }} />
          <div className="skel" style={{ width: "50%" }} />
        </div>
      ) : !rows.length ? (
        <div className="card">
          <Empty icon="flask" title="No recipes match" text="Try another category or clear the search." />
        </div>
      ) : (
        groups.map((group) => (
          <section key={group.cat}>
            <div className="section-head">
              <h2>{group.cat}</h2>
              <span className="list__sub">
                {group.rows.length} {group.rows.length === 1 ? "recipe" : "recipes"}
              </span>
            </div>
            <div className="list">
              {group.rows.map((recipe) => {
                const planned = plannedFor(recipe.name);
                const onHand = stock.get(recipe.name) ?? 0;
                return (
                  <button
                    key={recipe.id}
                    type="button"
                    className="list__item"
                    onClick={() => navigate(`/production/${recipe.id}`)}
                  >
                    <span className={`avatar${recipe.category === "Sorbet" ? " avatar--terra" : recipe.category === "Base" ? " avatar--blue" : ""}`}>
                      <Icon name="flask" size={18} />
                    </span>
                    <div className="list__main">
                      <span className="list__title">{recipe.name}</span>
                      <span className="list__sub">
                        {recipe.steps.length} steps · {lastFor(recipe.name) ? `last ${lastFor(recipe.name)}` : "never run"}
                      </span>
                    </div>
                    <div className="list__end" style={{ flexDirection: "column", alignItems: "flex-end", gap: 2 }}>
                      <Badge tone={planned > 0 ? "green" : "neutral"}>{planned > 0 ? `${num(planned)} planned` : `${num(onHand)} in stock`}</Badge>
                      <span className="list__sub">{onHand > 0 ? `${num(onHand)} bins on hand` : "no stock"}</span>
                    </div>
                    <Icon name="chevronRight" size={18} className="list__chev" />
                  </button>
                );
              })}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
