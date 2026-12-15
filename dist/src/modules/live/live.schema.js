import { z } from 'zod';
import { LIVE_ACCESS_MODES } from './live-session.model.js';
export const startLiveSchema = z.object({
    course_id: z.coerce.number().int().positive(),
    access_mode: z.enum(LIVE_ACCESS_MODES),
    scheduled_start_at: z.iso.datetime(),
    scheduled_end_at: z.iso.datetime(),
});
export const publicJoinSchema = z.object({
    display_name: z.string().trim().min(2).max(120),
});
export const requestDecisionSchema = z.object({
    status: z.enum(['accepted', 'rejected']),
});
export const publicTokenParamsSchema = z.object({ token: z.string().uuid() });
export const liveRequestParamsSchema = z.object({ requestId: z.string().uuid() });
export const publicTicketParamsSchema = z.object({ token: z.string().uuid(), ticket: z.string().uuid() });
//# sourceMappingURL=live.schema.js.map