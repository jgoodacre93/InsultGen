import { api } from "encore.dev/api";
import { metricsCollector, type MetricsSummary, type APICallMetrics } from "./metrics";

interface GetMetricsRequest {
  since?: string; // ISO date string
  limit?: number;
}

interface GetMetricsResponse {
  summary: MetricsSummary;
  recentCalls: APICallMetrics[];
}

interface ClearMetricsResponse {
  message: string;
}

// Retrieves OpenAI API performance metrics and recent call history.
export const getMetrics = api<GetMetricsRequest, GetMetricsResponse>(
  { expose: true, method: "GET", path: "/insults/admin/metrics" },
  async (req) => {
    const since = req.since ? new Date(req.since) : undefined;
    const limit = req.limit || 20;

    const summary = metricsCollector.getSummary(since);
    const recentCalls = metricsCollector.getRecentMetrics(limit);

    return {
      summary,
      recentCalls,
    };
  }
);

// Clears all collected metrics data.
export const clearMetrics = api<void, ClearMetricsResponse>(
  { expose: true, method: "DELETE", path: "/insults/admin/metrics" },
  async () => {
    metricsCollector.clearMetrics();
    return {
      message: "All metrics data has been cleared",
    };
  }
);
