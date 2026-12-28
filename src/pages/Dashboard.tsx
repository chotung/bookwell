import { Navigate, useNavigate } from "react-router";
import type { Me } from "../../shared/types";
import { ApiError, api, errorMessage } from "../api";
import { Button, ErrorNote, Loading } from "../components/ui";
import { useApi } from "../useApi";

export function Dashboard() {
  const { data: me, error } = useApi<Me>("/me");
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
        <Button variant="secondary" onClick={signOut}>
          Sign out
        </Button>
      </header>
    </div>
  );
}
