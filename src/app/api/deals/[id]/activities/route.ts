import { api } from "@/server/http";
import { activitySchema, addActivity } from "@/server/services/sales";

export const POST = api({ permission: "sales.write", body: activitySchema }, ({ ctx, params, body }) => addActivity(ctx, params.id!, body));
