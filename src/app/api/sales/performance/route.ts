import { api, rangeQuery } from "@/server/http";
import { getSalesPerformance } from "@/server/services/sales";

export const GET = api({ permission: "sales.read", query: rangeQuery }, ({ ctx, query }) => getSalesPerformance(ctx, query));
