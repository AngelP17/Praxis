"use client";

import { useCallback, useEffect, useState } from "react";
import { ErrorState } from "@/components/error-state";
import { LoadingSkeleton } from "@/components/loading-skeleton";
import { useToast } from "@/components/notifications";
import { ApiError, postJsonWithTimeout } from "@/lib/api";
import { canWriteTickets, readStoredUser } from "@/lib/auth";
import { IS_DEMO_MODE } from "@/lib/demo-mode";
import { loadTicketDetail, ticketConfidence } from "@/lib/ticket-case";
import type { TicketDetailPayload } from "@/types";
import { GhostAction, PrimaryAction, TopbarTitle, WorkbenchShell } from "./WorkbenchShell";

const PANEL =
  "overflow-hidden border border-[var(--praxis-line)] bg-[linear-gradient(180deg,rgba(19,18,31,0.96),rgba(10,10,20,0.94))] p-6";
const EYEBROW = "font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--praxis-mute)]";

const SURFACES = {
  decision: {
    title: "Ticket decision",
    note: "Praxis scored this ticket from its own fields. After you edit the ticket, re-rank it to score it again.",
  },
  readout: {
    title: "Ticket readout",
    note: "Nothing is sent from this page. To hand the ticket over, edit it and change the assignee.",
  },
  proof: {
    title: "Ticket record",
    note: "Proof objects are built from solution packs, so a ticket has none. This is what Praxis recorded for it.",
  },
};

const readable = (value?: string | null) => value?.replace(/[_-]+/g, " ") || "n/a";

/** What Praxis holds on one queue ticket. Packs and proofs describe the built-in cases only. */
export function TicketCaseBoard({ ticketId, surface }: { ticketId: string; surface: keyof typeof SURFACES }) {
  const { title, note } = SURFACES[surface];
  const toast = useToast();
  const [detail, setDetail] = useState<TicketDetailPayload | null>(null);
  const [failure, setFailure] = useState<"missing" | "error" | null>(null);
  const [canRank, setCanRank] = useState(false);
  const [ranking, setRanking] = useState(false);

  const load = useCallback(async () => {
    setFailure(null);
    try {
      setDetail(await loadTicketDetail(ticketId));
    } catch (error) {
      setDetail(null);
      setFailure(error instanceof ApiError && error.status === 404 ? "missing" : "error");
    }
  }, [ticketId]);

  useEffect(() => {
    setCanRank(!IS_DEMO_MODE && canWriteTickets(readStoredUser()));
    setDetail(null);
    void load();
  }, [load]);

  async function rerank() {
    setRanking(true);
    try {
      await postJsonWithTimeout(`/api/decisions/recompute/${encodeURIComponent(ticketId)}`, undefined);
      await load();
      toast.success("Ticket re-ranked", ticketId);
    } catch (error) {
      toast.error("Re-rank failed", error instanceof Error ? error.message : undefined);
    } finally {
      setRanking(false);
    }
  }

  const ticketParam = encodeURIComponent(ticketId);
  const topbar = (
    <TopbarTitle
      title={`${title} · ${ticketId}`}
      subtitle={detail?.ticket.status}
      right={
        detail ? (
          <>
            <GhostAction href={`/tickets/${ticketParam}`}>Edit ticket</GhostAction>
            <GhostAction href={`/replay/${ticketParam}`}>Replay</GhostAction>
            <PrimaryAction href={`/decision-center?ticket=${ticketParam}`}>Review approval</PrimaryAction>
          </>
        ) : null
      }
    />
  );

  if (!detail) {
    return (
      <WorkbenchShell runId={ticketId} topbar={topbar}>
        <div className="p-8">
          {failure ? (
            <ErrorState
              title={failure === "missing" ? "Ticket not found" : "Ticket unavailable"}
              message={failure === "missing" ? `Praxis has no ticket ${ticketId}.` : `The backend did not return ${ticketId}.`}
              onRetry={load}
            />
          ) : (
            <LoadingSkeleton />
          )}
        </div>
      </WorkbenchShell>
    );
  }

  const { ticket, decision, recommendations, linked_incident: incident } = detail;
  const facts: Array<[label: string, value: string]> = [
    ["Priority, out of 100", decision?.priority_score?.toFixed(1) ?? "n/a"],
    ["Confidence", decision?.confidence_score === undefined ? "n/a" : ticketConfidence(decision.confidence_score).toFixed(2)],
    ["Root cause", readable(decision?.root_cause_hypothesis)],
    ["Assignee", ticket.assignee || "Unassigned"],
    ["Requester", ticket.requester || "n/a"],
    ["Site", ticket.site || "n/a"],
    ["Category", ticket.category || "n/a"],
    ["Linked incident", incident ? [incident.id, incident.title].filter(Boolean).join(" · ") : "None"],
  ];

  return (
    <WorkbenchShell runId={ticketId} topbar={topbar}>
      <div className="grid grid-cols-1 grid-flow-dense gap-6 p-6 pb-28 md:p-8" data-testid="ticket-case" data-ticket={ticketId}>
        <article className={PANEL}>
          <div className={EYEBROW}>{ticketId}</div>
          <h1 className="mt-3 font-display text-[32px] font-medium leading-[1.1] tracking-[-0.025em]">{ticket.title}</h1>
          {ticket.description ? <p className="mt-4 text-[14px] leading-7">{ticket.description}</p> : null}
          <p className="mt-4 text-[14px] leading-7 text-[var(--praxis-muted)]">{note}</p>
          {surface === "decision" && canRank ? (
            <button
              type="button"
              onClick={() => void rerank()}
              disabled={ranking}
              className="mt-5 inline-flex border border-[var(--praxis-plasma)] px-4 py-3 font-mono text-[10px] uppercase tracking-[0.12em] transition-transform duration-700 hover:scale-105 disabled:cursor-wait disabled:opacity-70"
            >
              {ranking ? "Re-ranking" : "Re-rank"}
            </button>
          ) : null}
          <dl className="mt-6 grid grid-cols-2 grid-flow-dense gap-4 lg:grid-cols-4">
            {facts.map(([label, value]) => (
              <div key={label} className="min-w-0 border border-[var(--praxis-line)] p-3">
                <dt className={EYEBROW}>{label}</dt>
                <dd className="mt-2 break-words text-[15px] font-medium">{value}</dd>
              </div>
            ))}
          </dl>
        </article>

        <article className={PANEL}>
          <div className={EYEBROW}>Recommended actions</div>
          {recommendations.length > 0 ? (
            <ol className="mt-4 space-y-4">
              {recommendations.map((item) => (
                <li key={item.rank}>
                  <div className="text-[15px] font-medium">{item.action_label}</div>
                  <div className="mt-1 text-[13px] leading-6 text-[var(--praxis-muted)]">{item.rationale}</div>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-4 text-[14px] text-[var(--praxis-muted)]">No recommendation is recorded for this ticket.</p>
          )}
        </article>

        <article className={PANEL}>
          <div className={EYEBROW}>Recorded events</div>
          {detail.events.length > 0 ? (
            <ul className="mt-4 space-y-2 font-mono text-[11px] text-[var(--praxis-muted)]">
              {detail.events.map((event, index) => (
                <li key={`${event.event_ts}-${index}`}>
                  <span className="text-[var(--praxis-bone)]">{readable(event.event_type)}</span> · {event.actor_id || event.actor_type} · {event.event_ts}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-[14px] text-[var(--praxis-muted)]">No events are recorded for this ticket.</p>
          )}
        </article>
      </div>
    </WorkbenchShell>
  );
}
