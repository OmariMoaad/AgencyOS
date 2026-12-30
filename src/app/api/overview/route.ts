import { api } from "@/server/http";
import { getOverview } from "@/server/services/overview";

export const GET = api({}, ({ ctx }) => getOverview(ctx));
