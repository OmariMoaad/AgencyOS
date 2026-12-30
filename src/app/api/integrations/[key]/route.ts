import { z } from "zod";
import { AppError, api } from "@/server/http";
import { syncIntegration } from "@/server/services/integrations";
import { must, serviceClient } from "@/server/supabase";

export const maxDuration = 60;
export const POST = api({ permission: "integrations.manage" }, ({ ctx, params }) => syncIntegration(serviceClient(), ctx.orgId, params.key!, ctx.userId));
/** Turning one on starts in demo. Only a successful live sync can set "connected". */
export const PATCH = api({ permission: "integrations.manage", body: z.object({ enabled: z.boolean() }) }, async ({ ctx, params, body }) => {
  const rows = must(await serviceClient().from("integrations").update({ enabled: body.enabled, status: body.enabled ? "demo" : "disconnected" }).eq("organization_id", ctx.orgId).eq("provider", params.key!).select("id"));
  if (!rows.length) throw new AppError(404, "Unknown integration");
});
