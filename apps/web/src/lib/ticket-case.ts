import { ApiError, fetchJsonWithTimeout } from "@/lib/api";
import { getDemoTicketDetailFromSession, useDemoSessionStore } from "@/lib/demo/demo-session-store";
import { IS_DEMO_MODE } from "@/lib/demo-mode";
import type { TicketDetailPayload } from "@/types";

/** Load one ticket. Another ticket's data, such as a sample answer, counts as not found. */
export async function loadTicketDetail(ticketId: string): Promise<TicketDetailPayload> {
  const path = `/api/tickets/${encodeURIComponent(ticketId)}`;
  if (IS_DEMO_MODE) {
    const known = useDemoSessionStore.getState().tickets.some((ticket) => ticket.ticket_id === ticketId);
    if (!known) throw new ApiError(path, 404);
    return getDemoTicketDetailFromSession(ticketId);
  }
  const detail = await fetchJsonWithTimeout<TicketDetailPayload>(path);
  if (detail.ticket.ticket_id !== ticketId) throw new ApiError(path, 404);
  return detail;
}

/** Tickets are scored out of 100. Show their confidence on the 0 to 1 scale that events and proofs use. */
export const ticketConfidence = (confidence: number) => (confidence > 1 ? confidence / 100 : confidence);
