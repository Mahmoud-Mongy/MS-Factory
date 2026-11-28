import { useState } from "react";
import { useMutate, useTable } from "../data/queries";
import { punchWorkedMs } from "../data/selectors";
import { clockHMS, dayKey, fmtTime } from "../lib/format";
import { Badge, Button, Empty, Field, Input, PageHead, SearchInput } from "../ui/primitives";
import { Sheet, useConfirm } from "../ui/Sheet";
import { useToast } from "../ui/Toast";
import { Icon } from "../ui/Icon";
import type { Employee } from "../data/types";

export function Employees() {
  const notify = useToast();
  const confirm = useConfirm();
  const employees = useTable("employees", { order: { column: "name" } });
  const punches = useTable("punches", { order: { column: "clock_in", ascending: false } });
  const mutate = useMutate("employees");

  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState<Partial<Employee> | null>(null);
  const [saving, setSaving] = useState(false);

  const today = dayKey(Date.now());

  const rows = (employees.data ?? []).filter(
    (e) => !query.trim() || `${e.name} ${e.emp_id}`.toLowerCase().includes(query.trim().toLowerCase()),
  );

  const statusFor = (empId: string) => {
    const list = (punches.data ?? []).filter((p) => p.emp_id === empId && dayKey(p.clock_in) === today);
    const open = list.find((p) => !p.clock_out);
    return {
      open: !!open,
      todayMs: list.reduce((a, p) => a + punchWorkedMs(p), 0),
      since: open ? fmtTime(open.clock_in) : null,
    };
  };

  const save = async () => {
    if (!draft?.name?.trim() || !draft.emp_id?.toString().trim()) {
      notify("Name and employee ID are required", "error");
      return;
    }
    setSaving(true);
    try {
      const payload = { name: draft.name.trim(), emp_id: String(draft.emp_id).trim() };
      if (draft.id) await mutate.update(draft.id, payload);
      else await mutate.insert(payload);
      setDraft(null);
      notify("Employee saved", "success");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not save", "error");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (employee: Employee) => {
    if (!(await confirm({ title: "Remove employee?", message: `${employee.name} — past punches stay in the log.`, confirmLabel: "Remove", danger: true }))) return;
    await mutate.remove(employee.id);
    setDraft(null);
    notify("Employee removed", "success");
  };

  return (
    <div className="stack stack--lg">
      <PageHead
        eyebrow="Admin"
        title="Employees"
        sub="Names used on batches and the IDs used at the time clock."
        actions={
          <Button size="sm" variant="primary" icon="plus" onClick={() => setDraft({ name: "", emp_id: "" })}>
            Add
          </Button>
        }
      />

      <SearchInput value={query} onChange={setQuery} placeholder="Search the team…" />

      {rows.length ? (
        <div className="list">
          {rows.map((e) => {
            const status = statusFor(e.emp_id);
            return (
              <div key={e.id} className="list__item">
                <span className={`avatar${status.open ? " avatar--green" : ""}`}>{e.name.slice(0, 2).toUpperCase()}</span>
                <button
                  type="button"
                  className="list__main"
                  style={{ background: "none", border: 0, padding: 0, textAlign: "start" }}
                  onClick={() => setDraft({ ...e })}
                >
                  <span className="list__title">{e.name}</span>
                  <span className="list__sub">
                    #{e.emp_id} · {clockHMS(status.todayMs)} today
                    {status.since ? ` · in since ${status.since}` : ""}
                  </span>
                </button>
                <Badge tone={status.open ? "green" : "neutral"} dot>
                  {status.open ? "on floor" : "out"}
                </Badge>
                <button type="button" className="iconbtn iconbtn--ghost" aria-label={`Edit ${e.name}`} onClick={() => setDraft({ ...e })}>
                  <Icon name="edit" size={16} />
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="card">
          <Empty icon="users" title="No employees" text="Add the team so batches and punches can be attributed." />
        </div>
      )}

      <Sheet
        open={!!draft}
        title={draft?.id ? "Edit employee" : "New employee"}
        onClose={() => setDraft(null)}
        footer={
          <>
            {draft?.id && (
              <Button
                variant="danger"
                onClick={() => {
                  const target = employees.data?.find((e) => e.id === draft.id);
                  if (target) void remove(target);
                }}
              >
                Remove
              </Button>
            )}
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
            <Field label="Name">
              <Input value={draft.name ?? ""} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </Field>
            <Field label="Employee ID" hint="Used for clock-ins and pay records.">
              <Input
                value={draft.emp_id ?? ""}
                inputMode="numeric"
                onChange={(e) => setDraft({ ...draft, emp_id: e.target.value })}
                placeholder="1042"
              />
            </Field>
          </>
        )}
      </Sheet>
    </div>
  );
}
