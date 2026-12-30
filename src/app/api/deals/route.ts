import { api } from "@/server/http";
import { createDeal, listDeals, newDealSchema } from "@/server/services/sales";

export const GET = api({ permission: "sales.read" }, ({ ctx }) => listDeals(ctx.db));
export const POST = api({ permission: "sales.write", body: newDealSchema }, ({ ctx, body }) => createDeal(ctx, body));
