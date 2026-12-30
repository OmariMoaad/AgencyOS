import { z } from "zod";
import { api } from "@/server/http";
import { askKnowledge } from "@/server/services/knowledge";

export const maxDuration = 120;
const body = z.object({ conversation_id: z.uuid().optional(), question: z.string().trim().min(2, "Ask a question").max(1000) });
export const POST = api({ permission: "knowledge.read", body }, ({ ctx, body }) => askKnowledge(ctx, body));
