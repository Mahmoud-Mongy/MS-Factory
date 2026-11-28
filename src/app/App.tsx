import { useEffect, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AuthProvider, useAuth } from "./auth";
import { RouterProvider, match, useRouter } from "./router";
import { Shell } from "./Shell";
import { supabase } from "../lib/supabase";
import { env } from "../lib/env";
import { ConfirmProvider } from "../ui/Sheet";
import { ToastProvider } from "../ui/Toast";
import { Login } from "../screens/Login";
import { Dashboard } from "../screens/Dashboard";
import { Summary } from "../screens/Summary";
import { Production } from "../screens/Production";
import { BatchSetup } from "../screens/BatchSetup";
import { BatchRun } from "../screens/BatchRun";
import { BatchLabel } from "../screens/BatchLabel";
import { Inventory } from "../screens/Inventory";
import { StockHistory } from "../screens/StockHistory";
import { BatchLookup } from "../screens/BatchLookup";
import { Materials } from "../screens/Materials";
import { Receiving } from "../screens/Receiving";
import { Reorder } from "../screens/Reorder";
import { ItemCatalog } from "../screens/ItemCatalog";
import { MaterialLog } from "../screens/MaterialLog";
import { Supplies } from "../screens/Supplies";
import { Schedule } from "../screens/Schedule";
import { TimeClock } from "../screens/TimeClock";
import { Clients } from "../screens/Clients";
import { ClientDetail } from "../screens/ClientDetail";
import { Orders } from "../screens/Orders";
import { Invoices, InvoiceView } from "../screens/Invoices";
import { InvoiceNew } from "../screens/InvoiceNew";
import { Balances } from "../screens/Balances";
import { Catalog } from "../screens/Catalog";
import { Reports } from "../screens/Reports";
import { Audit } from "../screens/Audit";
import { Info } from "../screens/Info";
import { Admin } from "../screens/Admin";
import { Recipes, RecipeEditor } from "../screens/Recipes";
import { Employees } from "../screens/Employees";
import { ClientHome, ClientOrder, ClientOrders, ClientPortal } from "../screens/ClientPortal";
import { Button, Empty } from "../ui/primitives";

function Redirect({ to }: { to: string }) {
  const { navigate } = useRouter();
  useEffect(() => {
    navigate(to, { replace: true });
  }, [navigate, to]);
  return null;
}

function Splash() {
  return (
    <div className="splash">
      <img src="/logo.jpg" alt="Malak & Sons" width={64} height={64} />
      <div className="spinner" style={{ color: "var(--forest-600)" }} />
    </div>
  );
}

function NotFound() {
  const { navigate } = useRouter();
  return (
    <div className="card">
      <Empty icon="search" title="Page not found" text="That screen does not exist yet." action={<Button onClick={() => navigate("/")}>Go to summary</Button>} />
    </div>
  );
}

function StaffRoutes() {
  const { path, search } = useRouter();
  const { isAdmin } = useAuth();

  if (path === "/") return <Dashboard />;
  if (path === "/summary") return <Summary />;
  if (path === "/production") return <Production />;
  if (match(path, "/production/:id")) return <BatchSetup id={match(path, "/production/:id")!.id} />;
  if (match(path, "/production/:id/run")) return <BatchRun id={match(path, "/production/:id/run")!.id} search={search} />;
  if (match(path, "/production/:id/label")) return <BatchLabel search={search} />;
  if (path === "/inventory") return <Inventory />;
  if (path === "/inventory/history") return <StockHistory />;
  if (path === "/inventory/lookup") return <BatchLookup />;
  if (path === "/materials") return <Materials />;
  if (path === "/materials/receiving") return <Receiving search={search} />;
  if (path === "/materials/reorder") return <Reorder />;
  if (path === "/materials/items") return <ItemCatalog />;
  if (path === "/materials/log") return <MaterialLog />;
  if (path === "/supplies") return <Supplies />;
  if (path === "/schedule") return <Schedule />;
  if (path === "/timeclock") return <TimeClock />;
  if (path === "/reports") return <Reports />;
  if (path === "/audit") return <Audit />;
  if (path === "/info") return <Info />;

  const clientId = match(path, "/clients/:id");
  if (path === "/clients") return isAdmin ? <Clients /> : <Redirect to="/" />;
  if (clientId) return isAdmin ? <ClientDetail id={clientId.id} /> : <Redirect to="/" />;
  if (path === "/orders") return isAdmin ? <Orders /> : <Redirect to="/" />;
  if (path === "/invoices") return isAdmin ? <Invoices /> : <Redirect to="/" />;
  if (path === "/invoices/new") return isAdmin ? <InvoiceNew search={search} /> : <Redirect to="/" />;
  const invoiceId = match(path, "/invoices/:id");
  if (invoiceId) return isAdmin ? <InvoiceView id={invoiceId.id} /> : <Redirect to="/" />;
  if (path === "/balances") return isAdmin ? <Balances /> : <Redirect to="/" />;
  if (path === "/catalog") return isAdmin ? <Catalog /> : <Redirect to="/" />;
  if (path === "/admin") return isAdmin ? <Admin /> : <Redirect to="/" />;
  if (path === "/admin/recipes") return isAdmin ? <Recipes /> : <Redirect to="/" />;
  const recipeId = match(path, "/admin/recipes/:id");
  if (recipeId) return isAdmin ? <RecipeEditor id={recipeId.id} /> : <Redirect to="/" />;
  if (path === "/admin/employees") return isAdmin ? <Employees /> : <Redirect to="/" />;

  return <NotFound />;
}

function ClientRoutes() {
  const { path } = useRouter();
  if (path === "/client") return <ClientHome />;
  if (path === "/client/order") return <ClientOrder />;
  if (path === "/client/orders") return <ClientOrders />;
  if (path.startsWith("/client")) return <NotFound />;
  return <Redirect to="/client" />;
}

function Realtime() {
  const qc = useQueryClient();
  useEffect(() => {
    if (env.demo) return;
    const channel = supabase
      .channel("msf-db")
      .on("postgres_changes", { event: "*", schema: "public" }, (payload) => {
        const table = (payload as { table?: string }).table;
        if (table) void qc.invalidateQueries({ queryKey: [table] });
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [qc]);
  return null;
}

function Gate({ children }: { children: ReactNode }) {
  const { ready, user } = useAuth();
  if (!ready) return <Splash />;
  if (!user) return <Login />;
  return <>{children}</>;
}

function Routes() {
  const { role } = useAuth();
  if (role === "client") {
    return (
      <ClientPortal>
        <ClientRoutes />
      </ClientPortal>
    );
  }
  return (
    <Shell>
      <StaffRoutes />
    </Shell>
  );
}

export function App() {
  return (
    <ToastProvider>
      <ConfirmProvider>
        <RouterProvider>
          <AuthProvider>
            <Realtime />
            <Gate>
              <Routes />
            </Gate>
          </AuthProvider>
        </RouterProvider>
      </ConfirmProvider>
    </ToastProvider>
  );
}
