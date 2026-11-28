import { AuthProvider, useAuth } from "./auth";
import { RouterProvider, match, useRouter } from "./router";
import { Shell } from "./Shell";
import { ErpProvider, useErp } from "../erp/store";
import { ConfirmProvider } from "../ui/Sheet";
import { ToastProvider } from "../ui/Toast";
import { Banner, Skeleton } from "../ui/primitives";
import { Login } from "../screens/Login";
import { Dashboard } from "../screens/Dashboard";
import { Summary } from "../screens/Summary";
import { WorkOrders, WorkOrderDetail } from "../screens/WorkOrders";
import { Items, ItemDetail } from "../screens/Items";
import { Stock, Movements } from "../screens/Stock";
import { Invoices, InvoiceDetail } from "../screens/Invoices";
import { Payments } from "../screens/Payments";
import { Contacts, ContactDetail } from "../screens/Contacts";
import { Reports } from "../screens/Reports";
import { Accounts } from "../screens/Accounts";
import { Settings } from "../screens/Settings";
import { NotFound } from "../screens/NotFound";

function Routes() {
  const { path } = useRouter();

  const wo = match(path, "/work-orders/:id");
  if (wo) return <WorkOrderDetail id={Number(wo.id)} />;
  const item = match(path, "/items/:id");
  if (item) return <ItemDetail id={Number(item.id)} />;
  const inv = match(path, "/invoices/:id");
  if (inv) return <InvoiceDetail id={Number(inv.id)} />;
  const contact = match(path, "/contacts/:id");
  if (contact) return <ContactDetail id={Number(contact.id)} />;

  switch (path) {
    case "/":
      return <Dashboard />;
    case "/summary":
      return <Summary />;
    case "/work-orders":
      return <WorkOrders />;
    case "/items":
      return <Items />;
    case "/stock":
      return <Stock />;
    case "/movements":
      return <Movements />;
    case "/invoices":
      return <Invoices />;
    case "/payments":
      return <Payments />;
    case "/contacts":
      return <Contacts />;
    case "/reports":
      return <Reports />;
    case "/accounts":
      return <Accounts />;
    case "/settings":
      return <Settings />;
    default:
      return <NotFound />;
  }
}

function Workspace() {
  const { loading, error, reload } = useErp();
  return (
    <Shell>
      {error ? (
        <div className="stack">
          <Banner tone="danger" icon="alert">
            {error}
          </Banner>
          <button type="button" className="btn btn--primary" onClick={() => void reload()}>
            Try again
          </button>
        </div>
      ) : loading ? (
        <div className="stack">
          <Skeleton h={90} />
          <Skeleton h={140} />
          <Skeleton h={140} />
        </div>
      ) : (
        <Routes />
      )}
    </Shell>
  );
}

function Gate() {
  const { ready, session } = useAuth();
  if (!ready) return <div className="boot" />;
  if (!session) return <Login />;
  return (
    <ErpProvider>
      <Workspace />
    </ErpProvider>
  );
}

export function App() {
  return (
    <RouterProvider>
      <AuthProvider>
        <ToastProvider>
          <ConfirmProvider>
            <Gate />
          </ConfirmProvider>
        </ToastProvider>
      </AuthProvider>
    </RouterProvider>
  );
}
