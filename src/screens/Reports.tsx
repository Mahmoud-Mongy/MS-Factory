import { useCallback, useEffect, useState } from "react";
import { useErp } from "../erp/store";
import { callRpc } from "../erp/api";
import { endOfMonth, money, monthLabel, startOfMonth } from "../erp/format";
import { latestMonth } from "../erp/kpi";
import { useData } from "../erp/store";
import { Empty, PageHead, Section, Stat } from "../ui/primitives";
import { Segmented } from "../ui/Segmented";

interface PlRow {
  id: number;
  code: string;
  name: string;
  name_ar: string;
  type: string;
  amount: number;
}

interface PlResult {
  rows: PlRow[];
  income: number;
  expenses: number;
  net_profit: number;
  start_date: string;
  end_date: string;
}

interface TrialRow {
  id: number;
  code: string;
  name: string;
  name_ar: string;
  type: string;
  is_group: boolean;
  opening_balance: number;
  period_debit: number;
  period_credit: number;
  closing_balance: number;
}

interface TrialResult {
  rows: TrialRow[];
}

type Tab = "pl" | "trial";

export function Reports() {
  const b = useData();
  const { companyId } = useErp();
  const [tab, setTab] = useState<Tab>("pl");
  const [month, setMonth] = useState(() => latestMonth(b));
  const [pl, setPl] = useState<PlResult | null>(null);
  const [trial, setTrial] = useState<TrialResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const args = { p_company_id: companyId, p_start_date: startOfMonth(month), p_end_date: endOfMonth(month) };
      if (tab === "pl") setPl(await callRpc<PlResult>("get_profit_loss", args));
      else setTrial(await callRpc<TrialResult>("get_trial_balance", args));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load the report.");
    } finally {
      setLoading(false);
    }
  }, [companyId, month, tab]);

  useEffect(() => {
    void load();
  }, [load]);

  const months = [...new Set([month, latestMonth(b)])].sort().reverse();

  return (
    <div className="stack stack--lg">
      <PageHead eyebrow="Books" title="Reports" sub="Straight from the ledger: profit and loss, and the trial balance for any month." />

      <div className="filters">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: "pl", label: "Profit & loss" },
            { value: "trial", label: "Trial balance" },
          ]}
        />
        <select className="select" value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Month">
          {months.map((m) => (
            <option key={m} value={m}>
              {monthLabel(m)}
            </option>
          ))}
        </select>
      </div>

      {error && <div className="banner banner--danger">{error}</div>}

      {tab === "pl" && (
        <>
          <div className="grid grid--auto">
            <Stat label="Income" value={money(pl?.income ?? 0)} tone="accent" />
            <Stat label="Expenses" value={money(pl?.expenses ?? 0)} />
            <Stat label="Net profit" value={money(pl?.net_profit ?? 0)} tone={(pl?.net_profit ?? 0) >= 0 ? "accent" : "warn"} />
          </div>
          <Section title={`Profit & loss · ${monthLabel(month)}`}>
            {loading ? (
              <Empty icon="chart" title="Loading…" />
            ) : (pl?.rows.length ?? 0) === 0 ? (
              <Empty icon="chart" title="Nothing posted this month" />
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Code</th>
                      <th>Account</th>
                      <th>Type</th>
                      <th className="num">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pl?.rows.map((r) => (
                      <tr key={r.id}>
                        <td className="mono" data-label="Code">{r.code}</td>
                        <td data-label="Account">{r.name_ar || r.name}</td>
                        <td data-label="Type">{r.type}</td>
                        <td className="num mono" data-label="Amount">{money(r.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Section>
        </>
      )}

      {tab === "trial" && (
        <Section title={`Trial balance · ${monthLabel(month)}`}>
          {loading ? (
            <Empty icon="chart" title="Loading…" />
          ) : (trial?.rows.length ?? 0) === 0 ? (
            <Empty icon="chart" title="No balances" />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Account</th>
                    <th className="num">Debit</th>
                    <th className="num">Credit</th>
                    <th className="num">Closing</th>
                  </tr>
                </thead>
                <tbody>
                  {trial?.rows
                    .filter((r) => !r.is_group)
                    .map((r) => (
                      <tr key={r.id}>
                        <td className="mono" data-label="Code">{r.code}</td>
                        <td data-label="Account">{r.name_ar || r.name}</td>
                        <td className="num mono" data-label="Debit">{money(r.period_debit)}</td>
                        <td className="num mono" data-label="Credit">{money(r.period_credit)}</td>
                        <td className="num mono" data-label="Closing">{money(r.closing_balance)}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </Section>
      )}
    </div>
  );
}
