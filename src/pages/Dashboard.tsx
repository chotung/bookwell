import { Navigate, NavLink, Outlet, useNavigate, useOutletContext } from "react-router";
import type { Me } from "../../shared/types";
import { ApiError, api, errorMessage } from "../api";
import { Button, buttonStyles, ErrorNote, Loading } from "../components/ui";
import { useApi } from "../useApi";

const tabs = [
  { to: "/dashboard", label: "Bookings" },
  { to: "/dashboard/services", label: "Services" },
  { to: "/dashboard/settings", label: "Settings" },
];

interface DashboardContext {
  me: Me;
  reloadMe: () => void;
}
export const useDashboard = () => useOutletContext<DashboardContext>();

export function Dashboard() {
  const { data: me, error, reload } = useApi<Me>("/me");
  const navigate = useNavigate();

  if (error instanceof ApiError && error.status === 401) return <Navigate to="/" replace />;
  if (error) return <ErrorNote>{errorMessage(error)}</ErrorNote>;
  if (!me) return <Loading />;

  async function signOut() {
    await api("/auth/logout", "POST");
    navigate("/");
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">{me.business.name}</h1>
        <div className="flex gap-2">
          <a
            href={`/b/${me.business.slug}`}
            target="_blank"
            rel="noreferrer"
            className={buttonStyles.primary}
          >
            Open booking page
          </a>
          <Button variant="secondary" onClick={signOut}>
            Sign out
          </Button>
        </div>
      </header>
      <nav aria-label="Dashboard" className="mt-6 flex gap-6 border-b border-stone-300">
        {tabs.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end
            className="-mb-px border-b-2 border-transparent py-3 font-medium text-stone-600 hover:text-stone-900 aria-[current=page]:border-green-900 aria-[current=page]:text-green-900"
          >
            {tab.label}
          </NavLink>
        ))}
      </nav>
      <main className="py-8">
        <Outlet context={{ me, reloadMe: reload } satisfies DashboardContext} />
      </main>
    </div>
  );
}
