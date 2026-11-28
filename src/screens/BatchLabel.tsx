import { useEffect, useState } from "react";
import { useRouter } from "../app/router";
import { useTable } from "../data/queries";
import { fmtDate } from "../lib/format";
import { Button, Badge, PageHead } from "../ui/primitives";
import { Icon } from "../ui/Icon";

export function BatchLabel({ search }: { search: URLSearchParams }) {
  const { navigate } = useRouter();
  const business = useTable("business", { eq: { id: 1 } });
  const [qr, setQr] = useState("");

  const batch = search.get("batch") ?? "";
  const recipe = search.get("recipe") ?? "";
  const category = search.get("cat") ?? "";
  const bins = search.get("bins") ?? "0";
  const isMilk = search.get("milk") === "1";
  const at = search.get("at") ?? new Date().toISOString();

  const produced = new Date(at);
  const bestBefore = new Date(produced);
  bestBefore.setMonth(bestBefore.getMonth() + 6);

  useEffect(() => {
    let cancelled = false;
    void import("qrcode")
      .then((mod) =>
        mod.toDataURL(batch, { margin: 1, width: 260, color: { dark: "#123a2b", light: "#ffffff" } }),
      )
      .then((url) => !cancelled && setQr(url))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [batch]);

  return (
    <div className="stack stack--lg">
      <div className="no-print">
        <PageHead eyebrow="Batch complete" title="Print the label" sub="4 × 6 in label — apply it to the box before it goes in the freezer." />
      </div>

      <div className="print-area">
        <div className="label4x6 stack" style={{ alignItems: "center", gap: 6 }}>
          <img src="/logo.jpg" alt="" width={54} height={54} style={{ borderRadius: 12 }} />
          <div style={{ fontSize: 11, letterSpacing: "0.22em", textTransform: "uppercase", fontWeight: 700, color: "#4b5a52" }}>
            {business.data?.[0]?.name ?? "Malak & Sons"}
          </div>
          <div style={{ fontSize: 26, fontWeight: 800, lineHeight: 1.15, letterSpacing: "-0.02em" }}>{recipe}</div>
          <Badge tone="green">{category}</Badge>

          <div style={{ width: "100%", borderTop: "1px dashed #c9c2b5", margin: "10px 0" }} />

          <div className="mono" style={{ fontSize: 19, fontWeight: 700, letterSpacing: "0.02em" }}>{batch}</div>
          {qr && <img src={qr} alt={`QR ${batch}`} width={150} height={150} style={{ margin: "4px auto" }} />}

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px 14px", width: "100%", fontSize: 12, marginTop: 4 }}>
            <LabelKV k={isMilk ? "Produced" : "Bins"} v={isMilk ? `${bins} L` : bins} />
            <LabelKV k="Made" v={fmtDate(produced)} />
            <LabelKV k="Best before" v={fmtDate(bestBefore)} />
            <LabelKV k="Category" v={category} />
          </div>

          <div style={{ fontSize: 10, color: "#6b7a72", marginTop: 8 }}>
            Keep frozen at −18 °C · Do not refreeze after thawing
          </div>
        </div>
      </div>

      <div className="stack stack--sm no-print">
        <Button variant="primary" size="lg" block icon="print" onClick={() => window.print()}>
          Print label
        </Button>
        <Button variant="secondary" block icon="flask" onClick={() => navigate("/production")}>
          Start another batch
        </Button>
        <Button variant="ghost" block icon="home" onClick={() => navigate("/")}>
          Back to summary
        </Button>
      </div>
    </div>
  );
}

function LabelKV({ k, v }: { k: string; v: string }) {
  return (
    <div style={{ textAlign: "start" }}>
      <div style={{ fontSize: 9.5, textTransform: "uppercase", letterSpacing: "0.1em", color: "#6b7a72", fontWeight: 700 }}>{k}</div>
      <div style={{ fontWeight: 700 }}>{v}</div>
    </div>
  );
}

export function PrintHint() {
  return (
    <div className="no-print banner banner--info">
      <Icon name="print" size={18} />
      <div>Set the printer paper size to 4 × 6 in for a perfect label.</div>
    </div>
  );
}
