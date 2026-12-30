import { aiEnabled } from "@/server/ai";
import { api } from "@/server/http";

export const GET = api({}, async ({ ctx }) => ({ id: ctx.userId, name: ctx.name, role: ctx.role, permissions: ctx.permissions, ai: aiEnabled() ? "claude" as const : "demo" as const }));
