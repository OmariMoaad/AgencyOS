import "server-only";
import { NoAccess } from "@/components/kit";
import type { Permission } from "@/domain/permissions";
import { getContext } from "./http";

/** Shows the page only to roles that may open it. The API and Postgres refuse the data on their own. */
export async function Gate({ needs, children }: { needs: Permission; children: React.ReactNode }) {
  return (await getContext())?.permissions.includes(needs) ? children : <NoAccess />;
}
