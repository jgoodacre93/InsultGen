export interface APICallMetrics {
  operation: string;
  startTime: Date;
  endTime?: Date;
  responseTime?: number;
  success: boolean;
  error?: string;
  retryCount: number;
  tokensUsed?: number;
  estimatedCost?: number;
}

export interface MetricsSummary {
  totalCalls: number;
  successRate: number;
  averageResponseTime: number;
  totalRetries: number;
  estimatedTotalCost: number;
  failureReasons: Record<string, number>;
}

class MetricsCollector {
  private metrics: APICallMetrics[] = [];
  private readonly maxMetricsHistory = 1000;

  recordAPICall(metrics: APICallMetrics): void {
    // Calculate response time if end time is provided
    if (metrics.endTime && metrics.startTime) {
      metrics.responseTime = metrics.endTime.getTime() - metrics.startTime.getTime();
    }

    this.metrics.push(metrics);

    // Keep only the most recent metrics to prevent memory issues
    if (this.metrics.length > this.maxMetricsHistory) {
      this.metrics = this.metrics.slice(-this.maxMetricsHistory);
    }

    // Log significant events
    if (!metrics.success) {
      console.error(`OpenAI API call failed for ${metrics.operation}:`, {
        error: metrics.error,
        retryCount: metrics.retryCount,
        responseTime: metrics.responseTime,
      });
    } else if (metrics.retryCount > 0) {
      console.warn(`OpenAI API call succeeded after ${metrics.retryCount} retries for ${metrics.operation}`);
    }

    // Log slow responses (> 5 seconds)
    if (metrics.responseTime && metrics.responseTime > 5000) {
      console.warn(`Slow OpenAI API response for ${metrics.operation}: ${metrics.responseTime}ms`);
    }
  }

  getSummary(since?: Date): MetricsSummary {
    const relevantMetrics = since 
      ? this.metrics.filter(m => m.startTime >= since)
      : this.metrics;

    if (relevantMetrics.length === 0) {
      return {
        totalCalls: 0,
        successRate: 0,
        averageResponseTime: 0,
        totalRetries: 0,
        estimatedTotalCost: 0,
        failureReasons: {},
      };
    }

    const successfulCalls = relevantMetrics.filter(m => m.success);
    const totalRetries = relevantMetrics.reduce((sum, m) => sum + m.retryCount, 0);
    const totalResponseTime = relevantMetrics
      .filter(m => m.responseTime !== undefined)
      .reduce((sum, m) => sum + (m.responseTime || 0), 0);
    const totalCost = relevantMetrics.reduce((sum, m) => sum + (m.estimatedCost || 0), 0);

    const failureReasons: Record<string, number> = {};
    relevantMetrics
      .filter(m => !m.success && m.error)
      .forEach(m => {
        const reason = m.error!;
        failureReasons[reason] = (failureReasons[reason] || 0) + 1;
      });

    return {
      totalCalls: relevantMetrics.length,
      successRate: relevantMetrics.length > 0 ? successfulCalls.length / relevantMetrics.length : 0,
      averageResponseTime: relevantMetrics.length > 0 ? totalResponseTime / relevantMetrics.length : 0,
      totalRetries,
      estimatedTotalCost: totalCost,
      failureReasons,
    };
  }

  getRecentMetrics(limit: number = 10): APICallMetrics[] {
    return this.metrics.slice(-limit);
  }

  clearMetrics(): void {
    this.metrics = [];
  }
}

export const metricsCollector = new MetricsCollector();

// Cost estimation based on OpenAI pricing (approximate)
export function estimateOpenAICost(model: string, tokensUsed: number): number {
  const pricing: Record<string, { input: number; output: number }> = {
    'gpt-3.5-turbo': { input: 0.001, output: 0.002 }, // per 1K tokens
    'gpt-4': { input: 0.03, output: 0.06 }, // per 1K tokens
    'gpt-4-turbo': { input: 0.01, output: 0.03 }, // per 1K tokens
  };

  const modelPricing = pricing[model] || pricing['gpt-3.5-turbo'];
  // Rough estimation assuming 50/50 input/output split
  const avgCostPer1K = (modelPricing.input + modelPricing.output) / 2;
  return (tokensUsed / 1000) * avgCostPer1K;
}
