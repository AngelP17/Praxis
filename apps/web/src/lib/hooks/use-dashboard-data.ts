"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Ticket, Incident } from "@/types";
import { IS_DEMO_MODE } from "@/lib/demo-mode";
import { deriveDemoMetrics, useDemoSessionStore } from "@/lib/demo/demo-session-store";
import { fetchJsonWithTimeout } from "@/lib/api";

export type SystemStatus = "healthy" | "degraded" | "critical" | "unknown";

export type DashboardMetrics = {
  totalTickets: number;
  openTickets: number;
  criticalTickets: number;
  resolvedToday: number;
  incidentCount: number;
  slaRiskCount: number;
  systemStatus: SystemStatus;
};

export type DashboardState = {
  metrics: DashboardMetrics | null;
  recentTickets: Ticket[];
  activeIncidents: Incident[];
  status: "loading" | "ready" | "error";
  errorMessage: string | null;
  lastUpdated: number;
};

const initialState: DashboardState = {
  metrics: null,
  recentTickets: [],
  activeIncidents: [],
  status: "loading",
  errorMessage: null,
  lastUpdated: 0,
};

function calculateSystemStatus(metrics: DashboardMetrics): SystemStatus {
  if (metrics.criticalTickets > 5 || metrics.slaRiskCount > 10) return "critical";
  if (metrics.criticalTickets > 2 || metrics.slaRiskCount > 5) return "degraded";
  return "healthy";
}

export function useDashboardData() {
  const demoTickets = useDemoSessionStore((store) => store.tickets);
  const demoIncidents = useDemoSessionStore((store) => store.incidents);
  const demoMetrics = useMemo(() => deriveDemoMetrics(demoTickets, demoIncidents), [demoIncidents, demoTickets]);
  const [state, setState] = useState<DashboardState>(initialState);

  const refresh = useCallback(async () => {
    setState((s) => ({ ...s, status: "loading", errorMessage: null }));
    if (IS_DEMO_MODE) {
      const openTickets = demoTickets.filter((t) => !["Resolved", "Closed"].includes(t.status));
      const resolvedToday = demoTickets.filter((t) => {
        if (!t.resolved_at) return false;
        const resolved = new Date(t.resolved_at);
        const now = new Date();
        return resolved.toDateString() === now.toDateString();
      });
      const dashboardMetrics: DashboardMetrics = {
        totalTickets: demoTickets.length,
        openTickets: openTickets.length,
        criticalTickets: openTickets.filter((t) => t.priority_raw === "Critical").length,
        resolvedToday: resolvedToday.length,
        incidentCount: demoIncidents.length,
        slaRiskCount: demoMetrics.sla_breach_risk,
        systemStatus: "unknown",
      };
      dashboardMetrics.systemStatus = calculateSystemStatus(dashboardMetrics);
      setState({
        metrics: dashboardMetrics,
        recentTickets: openTickets.slice(0, 10),
        activeIncidents: demoIncidents.filter((i) => i.status !== "Closed" && i.status !== "Resolved").slice(0, 6),
        status: "ready",
        errorMessage: null,
        lastUpdated: Date.now(),
      });
      return;
    }
    try {
      const [metrics, incidents, tickets] = await Promise.allSettled([
        fetchJsonWithTimeout<{
          total_open: number;
          critical: number;
          sla_breach_risk: number;
          incident_clusters: number;
        }>("/api/metrics", 5000),
        fetchJsonWithTimeout<Incident[]>("/api/incidents", 5000),
        fetchJsonWithTimeout<Ticket[]>("/api/tickets?limit=50", 5000),
      ]);

      const errorMessages: string[] = [];
      if (metrics.status === "rejected") errorMessages.push(`Metrics: ${metrics.reason.message}`);
      if (incidents.status === "rejected") errorMessages.push(`Incidents: ${incidents.reason.message}`);
      if (tickets.status === "rejected") errorMessages.push(`Tickets: ${tickets.reason.message}`);

      const liveIncidents = incidents.status === "fulfilled" && Array.isArray(incidents.value) ? incidents.value : [];
      const liveTickets = tickets.status === "fulfilled" && Array.isArray(tickets.value) ? tickets.value : [];
      const openTickets = liveTickets.filter((t) => !["Resolved", "Closed"].includes(t.status));

      // A missing answer is not a zero: without all three there is no status to report.
      let dashboardMetrics: DashboardMetrics | null = null;
      if (metrics.status === "fulfilled" && errorMessages.length === 0) {
        const today = new Date().toDateString();
        dashboardMetrics = {
          totalTickets: liveTickets.length,
          openTickets: openTickets.length,
          criticalTickets: openTickets.filter((t) => t.priority_raw === "Critical").length,
          resolvedToday: liveTickets.filter((t) => t.resolved_at && new Date(t.resolved_at).toDateString() === today).length,
          incidentCount: liveIncidents.length,
          slaRiskCount: metrics.value.sla_breach_risk ?? 0,
          systemStatus: "unknown",
        };
        dashboardMetrics.systemStatus = calculateSystemStatus(dashboardMetrics);
      }

      setState({
        metrics: dashboardMetrics,
        recentTickets: openTickets.slice(0, 10),
        activeIncidents: liveIncidents.filter((i) => i.status !== "Closed" && i.status !== "Resolved").slice(0, 6),
        status: errorMessages.length > 0 ? "error" : "ready",
        errorMessage: errorMessages.length > 0 ? errorMessages.join("; ") : null,
        lastUpdated: Date.now(),
      });
    } catch (error) {
      setState({
        metrics: null,
        recentTickets: [],
        activeIncidents: [],
        status: "error",
        errorMessage: error instanceof Error ? error.message : "Live dashboard data unavailable.",
        lastUpdated: Date.now(),
      });
    }
  }, [demoIncidents, demoMetrics, demoTickets]);

  useEffect(() => {
    void refresh();
    const interval = window.setInterval(() => {
      void refresh();
    }, 30000);
    return () => window.clearInterval(interval);
  }, [refresh]);

  return { ...state, refresh };
}
