import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { useToast } from '../components/ui/use-toast';
import { BarChart3, Clock, AlertTriangle, DollarSign, Trash2, Loader2, RefreshCw } from 'lucide-react';
import backend from '~backend/client';

interface APICallMetrics {
  operation: string;
  startTime: string;
  endTime?: string;
  responseTime?: number;
  success: boolean;
  error?: string;
  retryCount: number;
  tokensUsed?: number;
  estimatedCost?: number;
}

interface MetricsSummary {
  totalCalls: number;
  successRate: number;
  averageResponseTime: number;
  totalRetries: number;
  estimatedTotalCost: number;
  failureReasons: Record<string, number>;
}

interface MetricsResponse {
  summary: MetricsSummary;
  recentCalls: APICallMetrics[];
}

export function MetricsPage() {
  const [metrics, setMetrics] = useState<MetricsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isClearing, setIsClearing] = useState(false);
  const { toast } = useToast();

  const loadMetrics = async () => {
    setIsLoading(true);
    try {
      const response = await backend.insult.getMetrics({
        limit: 50,
      });
      setMetrics(response);
    } catch (error) {
      console.error('Failed to load metrics:', error);
      toast({
        title: "Error",
        description: "Failed to load API metrics.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const clearMetrics = async () => {
    setIsClearing(true);
    try {
      await backend.insult.clearMetrics();
      setMetrics({
        summary: {
          totalCalls: 0,
          successRate: 0,
          averageResponseTime: 0,
          totalRetries: 0,
          estimatedTotalCost: 0,
          failureReasons: {},
        },
        recentCalls: [],
      });
      toast({
        title: "Metrics Cleared",
        description: "All metrics data has been cleared.",
      });
    } catch (error) {
      console.error('Failed to clear metrics:', error);
      toast({
        title: "Error",
        description: "Failed to clear metrics data.",
        variant: "destructive",
      });
    } finally {
      setIsClearing(false);
    }
  };

  useEffect(() => {
    loadMetrics();
  }, []);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 4,
    }).format(amount);
  };

  const formatDuration = (ms: number) => {
    if (ms < 1000) return `${ms.toFixed(0)}ms`;
    return `${(ms / 1000).toFixed(2)}s`;
  };

  const getStatusBadge = (success: boolean) => {
    return (
      <Badge variant={success ? "default" : "destructive"}>
        {success ? "Success" : "Failed"}
      </Badge>
    );
  };

  if (isLoading) {
    return (
      <div className="max-w-6xl mx-auto">
        <div className="text-center py-12">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Loading API metrics...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <h1 className="text-4xl font-bold tracking-tight flex items-center space-x-3">
            <BarChart3 className="h-8 w-8 text-blue-500" />
            <span>API Metrics</span>
          </h1>
          <p className="text-xl text-muted-foreground">
            OpenAI API performance monitoring and analytics
          </p>
        </div>
        
        <div className="flex items-center space-x-2">
          <Button onClick={loadMetrics} variant="outline" size="sm">
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
          <Button 
            onClick={clearMetrics} 
            disabled={isClearing}
            variant="destructive" 
            size="sm"
          >
            {isClearing ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Clearing...
              </>
            ) : (
              <>
                <Trash2 className="h-4 w-4 mr-2" />
                Clear Data
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      {metrics && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center space-x-2">
                <BarChart3 className="h-5 w-5 text-blue-500" />
                <span className="text-sm font-medium">Total Calls</span>
              </div>
              <div className="mt-2">
                <div className="text-2xl font-bold">{metrics.summary.totalCalls}</div>
                <p className="text-xs text-muted-foreground">
                  API requests made
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center space-x-2">
                <AlertTriangle className={`h-5 w-5 ${metrics.summary.successRate >= 0.95 ? 'text-green-500' : metrics.summary.successRate >= 0.90 ? 'text-yellow-500' : 'text-red-500'}`} />
                <span className="text-sm font-medium">Success Rate</span>
              </div>
              <div className="mt-2">
                <div className="text-2xl font-bold">{(metrics.summary.successRate * 100).toFixed(1)}%</div>
                <p className="text-xs text-muted-foreground">
                  Successful requests
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center space-x-2">
                <Clock className="h-5 w-5 text-orange-500" />
                <span className="text-sm font-medium">Avg Response Time</span>
              </div>
              <div className="mt-2">
                <div className="text-2xl font-bold">{formatDuration(metrics.summary.averageResponseTime)}</div>
                <p className="text-xs text-muted-foreground">
                  Average latency
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center space-x-2">
                <DollarSign className="h-5 w-5 text-green-500" />
                <span className="text-sm font-medium">Estimated Cost</span>
              </div>
              <div className="mt-2">
                <div className="text-2xl font-bold">{formatCurrency(metrics.summary.estimatedTotalCost)}</div>
                <p className="text-xs text-muted-foreground">
                  Total spending
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Failure Reasons */}
      {metrics && Object.keys(metrics.summary.failureReasons).length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Failure Analysis</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {Object.entries(metrics.summary.failureReasons).map(([reason, count]) => (
                <div key={reason} className="flex items-center justify-between p-3 bg-muted rounded-lg">
                  <div className="flex items-center space-x-2">
                    <AlertTriangle className="h-4 w-4 text-red-500" />
                    <span className="font-medium">{reason}</span>
                  </div>
                  <Badge variant="destructive">{count} failures</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Recent API Calls */}
      {metrics && metrics.recentCalls.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Recent API Calls</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="text-left p-2">Operation</th>
                    <th className="text-left p-2">Status</th>
                    <th className="text-left p-2">Response Time</th>
                    <th className="text-left p-2">Retries</th>
                    <th className="text-left p-2">Tokens</th>
                    <th className="text-left p-2">Cost</th>
                    <th className="text-left p-2">Timestamp</th>
                  </tr>
                </thead>
                <tbody>
                  {metrics.recentCalls.map((call, index) => (
                    <tr key={index} className="border-b hover:bg-muted/50">
                      <td className="p-2 font-medium">{call.operation}</td>
                      <td className="p-2">{getStatusBadge(call.success)}</td>
                      <td className="p-2">
                        {call.responseTime ? formatDuration(call.responseTime) : '-'}
                      </td>
                      <td className="p-2">
                        {call.retryCount > 0 ? (
                          <Badge variant="outline">{call.retryCount}</Badge>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td className="p-2">{call.tokensUsed || '-'}</td>
                      <td className="p-2">
                        {call.estimatedCost ? formatCurrency(call.estimatedCost) : '-'}
                      </td>
                      <td className="p-2 text-muted-foreground">
                        {new Date(call.startTime).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Empty State */}
      {metrics && metrics.summary.totalCalls === 0 && (
        <Card className="border-dashed">
          <CardContent className="text-center py-12">
            <div className="space-y-4">
              <div className="mx-auto w-16 h-16 bg-muted rounded-full flex items-center justify-center">
                <BarChart3 className="h-8 w-8 text-muted-foreground" />
              </div>
              <div>
                <h3 className="text-lg font-semibold">No Metrics Yet</h3>
                <p className="text-muted-foreground mb-4">
                  Start using the insult generator or battle system to see API metrics here.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
