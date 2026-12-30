import { api } from "@/server/http";
import { getDeal, updateDeal, updateDealSchema } from "@/server/services/sales";

export const GET = api({ permission: "sales.read" }, ({ ctx, params }) => getDeal(ctx.db, params.id!));
export const PATCH = api({ permission: "sales.write", body: updateDealSchema }, ({ ctx, params, body }) => updateDeal(ctx, params.id!, body));
