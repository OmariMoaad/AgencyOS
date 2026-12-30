import { z } from "zod";
import { api } from "@/server/http";
import { askAnalyst } from "@/server/services/analyst";

export const maxDuration = 120;
const body = z.object({ conversation_id: z.uuid().optional(), question: z.string().trim().min(2, "Ask a question").max(1000) });
export const POST = api({ permission: "bi.read", body }, ({ ctx, body }) => askAnalyst(ctx, body));
