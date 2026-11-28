import { useRouter } from "../app/router";
import { useAuth } from "../app/auth";
import { PageHead, Section, Tile } from "../ui/primitives";
import { env } from "../lib/env";
import { KV } from "../ui/primitives";
import { supabaseUrlLabel } from "../lib/host";

export function Admin() {
  const { navigate } = useRouter();
  const { isAdmin, user, role } = useAuth();

  if (!isAdmin) {
    return (
      <div className="card">
        <PageHead eyebrow="Company" title="Owner only" sub="Ask the owner account for access to recipes, staff and settings." />
      </div>
    );
  }

  return (
    <div className="stack stack--lg">
      <PageHead eyebrow="Company" title="Admin" sub="The small number of things that change how the whole factory runs." />

      <Section title="Production">
        <div className="grid grid--2 md:grid--3">
          <Tile icon="flask" title="Recipes" sub="Steps, weights, categories" onClick={() => navigate("/admin/recipes")} />
          <Tile icon="calendar" title="Schedule" sub="Plan the week" tone="blue" onClick={() => navigate("/schedule")} />
          <Tile icon="users" title="Employees" sub="Names and clock IDs" tone="amber" onClick={() => navigate("/admin/employees")} />
        </div>
      </Section>

      <Section title="Sales">
        <div className="grid grid--2 md:grid--3">
          <Tile icon="grid" title="Catalog" sub="Show or hide products" onClick={() => navigate("/catalog")} />
          <Tile icon="users" title="Clients" sub="Prices and portal IDs" tone="plum" onClick={() => navigate("/clients")} />
          <Tile icon="info" title="Business info" sub="Address, payments, geofence" tone="blue" onClick={() => navigate("/info")} />
        </div>
      </Section>

      <Section title="Workspace">
        <div className="card">
          <KV k="Signed in" v={user?.email ?? "—"} />
          <KV k="Role" v={<span style={{ textTransform: "capitalize" }}>{role}</span>} />
          <KV k="Database" v={<span className="mono" style={{ fontSize: 12 }}>{supabaseUrlLabel(env.supabaseUrl)}</span>} />
          <KV k="Source" v={env.demo ? "Demo data" : "Live Supabase"} />
        </div>
      </Section>
    </div>
  );
}
