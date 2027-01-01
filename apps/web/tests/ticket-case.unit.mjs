import assert from "node:assert/strict";
import { test } from "node:test";

import { SRC } from "./support/src-loader.mjs";

const { builtInPackForTicket, eventForBuiltInTicket, queueTicketId } = await import(
  new URL("lib/active-case.ts", SRC).href
);

const events = [
  { event_id: "evt-newest", source: "validation" },
  { event_id: "evt-wan", source: "network_monitor" },
  { event_id: "evt-printer", source: "praxis.adapters.printer" },
];

test("a queue ticket never borrows an event or a proof pack", () => {
  for (const ticketId of ["IT-20270001", "INC-DEMO-001"]) {
    assert.equal(queueTicketId(ticketId), ticketId);
    assert.equal(builtInPackForTicket(ticketId), null);
    assert.equal(eventForBuiltInTicket(ticketId, events), undefined);
  }
});

test("a built-in case opens its own pack and event", () => {
  assert.equal(queueTicketId("INC-4814"), null);
  assert.equal(builtInPackForTicket("INC-4814"), "network-edge-failover");
  assert.equal(eventForBuiltInTicket("INC-4814", events).event_id, "evt-wan");
  assert.equal(builtInPackForTicket("INC-4821"), "manufacturing-printer-gpo");
  assert.equal(eventForBuiltInTicket("INC-4821", events).event_id, "evt-printer");
});

test("a page opened without a ticket has none", () => {
  assert.equal(queueTicketId(null), null);
  assert.equal(queueTicketId(""), null);
});
