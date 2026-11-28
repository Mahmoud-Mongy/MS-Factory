import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../app/auth";
import { useMutate, useTable } from "../data/queries";
import { clockHMS, dayKey, fmtTime, num } from "../lib/format";
import { punchWorkedMs } from "../data/selectors";
import { Badge, Button, Empty, PageHead, Select, Stat } from "../ui/primitives";
import { useToast } from "../ui/Toast";
import type { BreakSpan, Punch } from "../data/types";

const distanceMetres = (lat1: number, lng1: number, lat2: number, lng2: number): number => {
  const R = 6_371_000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
};

const getPosition = (): Promise<{ lat: number; lng: number } | null> =>
  new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 },
    );
  });

const lastSpanOpen = (spans: BreakSpan[] | undefined): number => {
  const list = spans ?? [];
  const idx = [...list].reverse().findIndex((s) => !s.end);
  return idx === -1 ? -1 : list.length - 1 - idx;
};

export function TimeClock() {
  const { user } = useAuth();
  const notify = useToast();
  const employees = useTable("employees", { order: { column: "emp_id" } });
  const punches = useTable("punches", { order: { column: "clock_in", ascending: false } });
  const business = useTable("business", { eq: { id: 1 } });
  const mutate = useMutate("punches");

  const biz = business.data?.[0];
  const [empName, setEmpName] = useState("");
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    if (!empName && employees.data?.length) setEmpName(employees.data[0].name);
  }, [empName, employees.data]);

  const employee = (employees.data ?? []).find((e) => e.name === empName);
  const today = dayKey(Date.now());
  const todays = useMemo(
    () => (punches.data ?? []).filter((p) => dayKey(p.clock_in) === today),
    [punches.data, today],
  );
  const mine = todays.filter((p) => p.emp_id === (employee?.emp_id ?? empName)).sort((a, b) => +new Date(b.clock_in) - +new Date(a.clock_in));
  const open = mine.find((p) => !p.clock_out);

  const geo = async (): Promise<{ dist: number | null; flag: boolean }> => {
    if (!biz?.geo_on || biz.geo_lat == null || biz.geo_lng == null) return { dist: null, flag: false };
    const pos = await getPosition();
    if (!pos) return { dist: null, flag: false };
    const dist = distanceMetres(pos.lat, pos.lng, biz.geo_lat, biz.geo_lng);
    return { dist, flag: dist > (biz.geo_radius_m ?? 250) };
  };

  const act = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      notify(e instanceof Error ? e.message : "Action failed", "error");
    } finally {
      setBusy(false);
    }
  };

  const clockIn = () =>
    act(async () => {
      if (!employee) {
        notify("Pick an employee", "error");
        return;
      }
      if (open) {
        notify("Already clocked in", "error");
        return;
      }
      const { dist, flag } = await geo();
      await mutate.insert({
        emp_id: employee.emp_id,
        emp_name: employee.name,
        clock_in: new Date().toISOString(),
        clock_out: null,
        breaks: [],
        lunches: [],
        in_lat: null,
        in_lng: null,
        in_dist: dist,
        out_lat: null,
        out_lng: null,
        out_dist: null,
        geo_flag: flag,
      });
      notify(`${employee.name} clocked in${flag ? " — outside the geofence" : ""}`, flag ? "error" : "success");
    });

  const clockOut = (punch: Punch) =>
    act(async () => {
      const { dist, flag } = await geo();
      await mutate.update(punch.id, {
        clock_out: new Date().toISOString(),
        out_dist: dist,
        geo_flag: punch.geo_flag || flag,
      });
      notify("Clocked out", "success");
    });

  const toggleBreak = (punch: Punch, kind: "breaks" | "lunches") =>
    act(async () => {
      const spans = [...(punch[kind] ?? [])];
      const openIdx = lastSpanOpen(spans);
      if (openIdx >= 0) spans[openIdx] = { ...spans[openIdx], end: Date.now() };
      else spans.push({ start: Date.now() });
      await mutate.update(punch.id, { [kind]: spans });
    });

  const breakOpen = open ? lastSpanOpen(open.breaks) >= 0 : false;
  const lunchOpen = open ? lastSpanOpen(open.lunches) >= 0 : false;

  const workedToday = todays.reduce((a, p) => a + punchWorkedMs(p, now), 0);

  return (
    <div className="stack stack--lg">
      <PageHead eyebrow="Operations" title="Time clock" sub="Clock in, take breaks, clock out. Geofence optional." />

      <div className="grid grid--2 md:grid--3">
        <Stat label="On the floor" value={todays.filter((p) => !p.clock_out).length} sub="Open punches" tone="accent" />
        <Stat label="Hours today" value={clockHMS(workedToday)} sub="All employees" />
        <Stat label="Punches" value={todays.length} sub="Today" />
      </div>

      <div className="card card--pad-lg stack">
        <Select value={empName} onChange={(e) => setEmpName(e.target.value)}>
          <option value="">Select employee…</option>
          {(employees.data ?? []).map((e) => (
            <option key={e.id} value={e.name}>
              {e.name} · #{e.emp_id}
            </option>
          ))}
        </Select>

        {employee ? (
          <>
            <div className="row row--between">
              <div>
                <div className="field__label">Status</div>
                <div style={{ fontSize: 20, fontWeight: 700 }}>
                  {open ? (breakOpen ? "On break" : lunchOpen ? "At lunch" : "Working") : "Clocked out"}
                </div>
              </div>
              <Badge tone={open ? "green" : "neutral"} dot>
                {open ? fmtTime(open.clock_in) : "—"}
              </Badge>
            </div>

            <div className="big-number" style={{ textAlign: "center" }}>
              {open ? clockHMS(punchWorkedMs(open, now)) : "00:00:00"}
            </div>

            {open ? (
              <div className="stack stack--sm">
                <div className="grid grid--2">
                  <Button variant={breakOpen ? "warn" : "secondary"} icon="clock" loading={busy} onClick={() => void toggleBreak(open, "breaks")}>
                    {breakOpen ? "End break" : "Start break"}
                  </Button>
                  <Button variant={lunchOpen ? "warn" : "secondary"} icon="clock" loading={busy} onClick={() => void toggleBreak(open, "lunches")}>
                    {lunchOpen ? "End lunch" : "Start lunch"}
                  </Button>
                </div>
                <Button variant="primary" size="lg" block icon="logout" loading={busy} onClick={() => void clockOut(open)}>
                  Clock out
                </Button>
              </div>
            ) : (
              <Button variant="primary" size="lg" block icon="clock" loading={busy} onClick={() => void clockIn()}>
                Clock in
              </Button>
            )}

            {biz?.geo_on && (
              <p className="field__hint">
                Geofence is on — the device location is checked within {biz.geo_radius_m} m of the factory.
              </p>
            )}
          </>
        ) : (
          <Empty icon="users" title="No employees yet" text="Add the team in Admin → Employees to use the time clock." />
        )}
      </div>

      <div>
        <div className="section-head">
          <h2>Today</h2>
          <span className="list__sub">{todays.length} punches</span>
        </div>
        {todays.length ? (
          <div className="list">
            {[...todays]
              .sort((a, b) => +new Date(b.clock_in) - +new Date(a.clock_in))
              .map((p) => (
                <div key={p.id} className="list__item">
                  <span className={`avatar${p.clock_out ? "" : " avatar--blue"}`}>{p.emp_name.slice(0, 2).toUpperCase()}</span>
                  <div className="list__main">
                    <span className="list__title">{p.emp_name}</span>
                    <span className="list__sub">
                      {fmtTime(p.clock_in)} → {p.clock_out ? fmtTime(p.clock_out) : "now"}
                      {p.geo_flag ? " · outside geofence" : ""}
                    </span>
                  </div>
                  <div className="list__end" style={{ flexDirection: "column", alignItems: "flex-end", gap: 2 }}>
                    <span className="num" style={{ fontWeight: 700 }}>
                      {clockHMS(punchWorkedMs(p, now))}
                    </span>
                    <span className="list__sub">{p.clock_out ? "closed" : "open"}</span>
                  </div>
                </div>
              ))}
          </div>
        ) : (
          <div className="card">
            <Empty icon="clock" title="Nobody clocked in yet today" />
          </div>
        )}
      </div>

      <p className="field__hint" style={{ textAlign: "center" }}>
        Signed in as {user?.email} · {num(todays.length)} punches today
      </p>
    </div>
  );
}
