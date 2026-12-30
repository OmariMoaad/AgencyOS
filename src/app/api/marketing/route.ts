import { z } from "zod";
import { api, rangeQuery } from "@/server/http";
import { getMarketing } from "@/server/services/marketing";

const query = rangeQuery.and(z.object({ platform: z.enum(["meta", "google", "tiktok", "email"]).optional(), campaign: z.uuid().optional() }));
export const GET = api({ permission: "marketing.read", query }, ({ ctx, query: { from, to, ...filter } }) => getMarketing(ctx.db, { from, to }, filter));
