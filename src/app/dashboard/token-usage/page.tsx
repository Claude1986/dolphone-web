"use client";

import { useEffect, useState } from "react";
import { useTranslation } from "@/contexts/LanguageContext";
import { getTokenUsage, getTokenBalance, TokenUsageStats, TokenBalanceResponse } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, Coins, Calendar, TrendingUp, BarChart3, ArrowUp, ArrowDown, DollarSign, HelpCircle, X, ExternalLink, Wallet, CheckCircle, AlertCircle } from "lucide-react";

// Pricing constants (per million tokens) - from https://ai.google.dev/gemini-api/docs/pricing
// Only base models, without agent prefixes (planner-, critic-, etc.)
const MODEL_PRICING: Record<string, { input: number; output: number; name: string }> = {
  // Live API (audio tokens)
  "gemini-live": { input: 3.00, output: 12.00, name: "Gemini Live API" },
  // Gemini 2.5 Flash (text)
  "gemini-2.5-flash": { input: 0.30, output: 2.50, name: "Gemini 2.5 Flash" },
  // Gemini 2.5 Flash Lite
  "gemini-2.5-flash-lite": { input: 0.10, output: 0.40, name: "Gemini 2.5 Flash Lite" },
  // Gemini 2.0 Flash
  "gemini-2.0-flash": { input: 0.10, output: 0.40, name: "Gemini 2.0 Flash" },
  // Gemini 2.0 Flash Lite
  "gemini-2.0-flash-lite": { input: 0.075, output: 0.30, name: "Gemini 2.0 Flash Lite" },
  // Gemini 2.5 Pro
  "gemini-2.5-pro": { input: 1.25, output: 10.00, name: "Gemini 2.5 Pro" },
  // Gemini 3 Pro Preview
  "gemini-3-pro-preview": { input: 2.00, output: 12.00, name: "Gemini 3 Pro Preview" },
};

// Extract base model name from token_type (strip agent prefixes like planner-, critic-, etc.)
function getBaseModel(tokenType: string): string {
  // Common agent prefixes to strip
  const agentPrefixes = ['planner-', 'critic-', 'actor-', 'supervisor-', 'agent-'];
  let baseModel = tokenType;
  for (const prefix of agentPrefixes) {
    if (baseModel.startsWith(prefix)) {
      baseModel = baseModel.slice(prefix.length);
      break; // Only strip one prefix
    }
  }
  return baseModel;
}

// Default pricing for unknown models (use Gemini 2.5 Flash as fallback)
const DEFAULT_PRICING = { input: 0.30, output: 2.50, name: "Unknown Model" };

// Unique pricing list for display in help modal
const PRICING_LIST = [
  { name: "Gemini Live API", input: 3.00, output: 12.00, noteKey: "voice" },
  { name: "Gemini 3 Pro Preview", input: 2.00, output: 12.00, noteKey: "preview" },
  { name: "Gemini 2.5 Pro", input: 1.25, output: 10.00, noteKey: "advanced" },
  { name: "Gemini 2.5 Flash", input: 0.30, output: 2.50, noteKey: "fast" },
  { name: "Gemini 2.5 Flash Lite", input: 0.10, output: 0.40, noteKey: "lite" },
  { name: "Gemini 2.0 Flash", input: 0.10, output: 0.40, noteKey: "legacy" },
  { name: "Gemini 2.0 Flash Lite", input: 0.075, output: 0.30, noteKey: "legacyLite" },
];

// Get pricing for a token type (handles agent prefixes)
function getPricing(tokenType: string): { input: number; output: number; name: string } {
  // First strip agent prefix to get base model
  const baseModel = getBaseModel(tokenType);

  // Check exact match with base model
  if (MODEL_PRICING[baseModel]) {
    return MODEL_PRICING[baseModel];
  }
  // Check if it contains a known model name
  for (const [key, value] of Object.entries(MODEL_PRICING)) {
    if (baseModel.includes(key)) {
      return value;
    }
  }
  return { ...DEFAULT_PRICING, name: baseModel };
}

// Format token count for display
function formatTokens(tokens: number): string {
  if (tokens >= 1000000) {
    return `${(tokens / 1000000).toFixed(2)}M`;
  }
  if (tokens >= 1000) {
    return `${(tokens / 1000).toFixed(1)}k`;
  }
  return tokens.toString();
}

// Calculate cost in USD for a specific token type
function calculateCost(promptTokens: number, responseTokens: number, tokenType?: string): number {
  const pricing = tokenType ? getPricing(tokenType) : getPricing("gemini-live");
  const inputCost = (promptTokens / 1_000_000) * pricing.input;
  const outputCost = (responseTokens / 1_000_000) * pricing.output;
  return inputCost + outputCost;
}

// Calculate total cost for all token types (used for summary)
function calculateTotalCost(byType: Array<{ token_type: string; total_prompt_tokens?: number; total_response_tokens?: number }>): number {
  // First aggregate by base model to avoid double counting
  const aggregated = aggregateByBaseModel(byType);
  return aggregated.reduce((total, item) => {
    return total + calculateCost(item.total_prompt_tokens, item.total_response_tokens, item.base_model);
  }, 0);
}

// Aggregate token usage by base model (strip agent prefixes and merge)
interface AggregatedModelUsage {
  base_model: string;
  total_tokens: number;
  total_prompt_tokens: number;
  total_response_tokens: number;
}

function aggregateByBaseModel(
  byType: Array<{ token_type: string; total_tokens?: number; total_prompt_tokens?: number; total_response_tokens?: number }>
): AggregatedModelUsage[] {
  const modelMap = new Map<string, AggregatedModelUsage>();

  for (const item of byType) {
    const baseModel = getBaseModel(item.token_type);
    const existing = modelMap.get(baseModel);

    if (existing) {
      existing.total_tokens += item.total_tokens || 0;
      existing.total_prompt_tokens += item.total_prompt_tokens || 0;
      existing.total_response_tokens += item.total_response_tokens || 0;
    } else {
      modelMap.set(baseModel, {
        base_model: baseModel,
        total_tokens: item.total_tokens || 0,
        total_prompt_tokens: item.total_prompt_tokens || 0,
        total_response_tokens: item.total_response_tokens || 0,
      });
    }
  }

  // Sort by total tokens descending
  return Array.from(modelMap.values()).sort((a, b) => b.total_tokens - a.total_tokens);
}

// Format cost for display
function formatCost(cost: number): string {
  if (cost < 0.01) {
    return `$${cost.toFixed(4)}`;
  }
  return `$${cost.toFixed(2)}`;
}

// Generate last N days date array (YYYY-MM-DD format)
function generateDateRange(days: number): string[] {
  const dates: string[] = [];
  const today = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(today);
    date.setDate(date.getDate() - i);
    dates.push(date.toISOString().split('T')[0]);
  }
  return dates;
}

export default function TokenUsagePage() {
  const { t } = useTranslation();

  const [stats, setStats] = useState<TokenUsageStats | null>(null);
  const [tokenBalance, setTokenBalance] = useState<TokenBalanceResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [showPricingHelp, setShowPricingHelp] = useState(false);
  const days = 30; // Fixed to 30 days

  useEffect(() => {
    async function fetchData() {
      setLoading(true);
      try {
        const [usageResult, balanceResult] = await Promise.all([
          getTokenUsage({ days }),
          getTokenBalance()
        ]);
        if (usageResult.data) {
          setStats(usageResult.data);
        }
        if (balanceResult.data) {
          setTokenBalance(balanceResult.data);
        }
      } catch (error) {
        console.error("Error fetching token data:", error);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [days]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  // Aggregate daily data by date (sum across token types)
  const dailyAggregated: Record<string, { tokens: number; sessions: number }> = {};
  (stats?.daily || []).forEach((item) => {
    if (!dailyAggregated[item.usage_date]) {
      dailyAggregated[item.usage_date] = { tokens: 0, sessions: 0 };
    }
    dailyAggregated[item.usage_date].tokens += item.total_tokens;
    dailyAggregated[item.usage_date].sessions += item.session_count;
  });

  // Generate fixed 30-day date range for chart
  const dateRange = generateDateRange(30);
  const chartData = dateRange.map((date) => ({
    date,
    tokens: dailyAggregated[date]?.tokens || 0,
    sessions: dailyAggregated[date]?.sessions || 0,
  }));

  // Find max for scaling (use actual data max, or 1 if no data)
  const maxTokens = Math.max(...chartData.map((d) => d.tokens), 1);

  // Count active days (days with data)
  const activeDays = chartData.filter(d => d.tokens > 0).length;

  // Format date for display based on locale
  const formatDate = (dateStr: string): string => {
    const date = new Date(dateStr);
    return date.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    });
  };

  return (
    <div className="space-y-8">
      {/* Pricing Help Modal */}
      {showPricingHelp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setShowPricingHelp(false)}>
          <div className="relative mx-4 max-w-lg w-full rounded-xl bg-white dark:bg-gray-900 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-gray-200 dark:border-gray-700 px-6 py-4">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">{t("tokenUsage.pricingHelp")}</h2>
              <button
                onClick={() => setShowPricingHelp(false)}
                className="rounded-lg p-1 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
              >
                <X className="h-5 w-5 text-gray-500" />
              </button>
            </div>
            <div className="p-6">
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                {t("tokenUsage.priceUnit")}
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-200 dark:border-gray-700">
                      <th className="py-2 text-left font-medium text-gray-500">{t("tokenUsage.model")}</th>
                      <th className="py-2 text-right font-medium text-gray-500">{t("tokenUsage.input")}</th>
                      <th className="py-2 text-right font-medium text-gray-500">{t("tokenUsage.output")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {PRICING_LIST.map((item) => (
                      <tr key={item.name} className="border-b border-gray-100 dark:border-gray-800">
                        <td className="py-2">
                          <span className="text-gray-900 dark:text-white">{item.name}</span>
                        </td>
                        <td className="py-2 text-right font-mono text-green-600 dark:text-green-400">${item.input}</td>
                        <td className="py-2 text-right font-mono text-purple-600 dark:text-purple-400">${item.output}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
                <a
                  href="https://ai.google.dev/gemini-api/docs/pricing"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
                >
                  <ExternalLink className="h-4 w-4" />
                  {t("tokenUsage.viewOfficialPricing")}
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
              {t("tokenUsage.title")}
            </h1>
            <button
              onClick={() => setShowPricingHelp(true)}
              className="rounded-full p-1 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
              title={t("tokenUsage.pricingHelp")}
            >
              <HelpCircle className="h-5 w-5 text-gray-400 hover:text-blue-500" />
            </button>
          </div>
          <p className="text-gray-600 dark:text-gray-400">
            {t("tokenUsage.subtitle")}
          </p>
        </div>
      </div>

      {/* Token Balance Card */}
      {tokenBalance && (
        <Card className="border-emerald-200 bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-950/30 dark:to-teal-950/30 dark:border-emerald-800">
          <CardContent className="p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500">
                  <Wallet className="h-7 w-7 text-white" />
                </div>
                <div>
                  <p className="text-sm text-gray-600 dark:text-gray-400">{t("tokens.balance")}</p>
                  <p className="text-3xl font-bold text-gray-900 dark:text-white">
                    {tokenBalance.balance.toLocaleString()}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {tokenBalance.canStartConversation ? (
                  <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                    <CheckCircle className="h-5 w-5" />
                    <span className="text-sm font-medium">{t("tokenUsage.canStartConversation")}</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-red-600 dark:text-red-400">
                    <AlertCircle className="h-5 w-5" />
                    <span className="text-sm font-medium">{t("tokenUsage.cannotStart")}</span>
                  </div>
                )}
              </div>
            </div>
            <div className="mt-3 text-sm text-gray-500 dark:text-gray-400">
              {t("tokenUsage.minRequired").replace("{count}", tokenBalance.minToStart.toLocaleString())}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {/* Total Tokens */}
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-100 dark:bg-blue-900">
                <Coins className="h-6 w-6 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">{t("tokenUsage.totalTokens")}</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">
                  {formatTokens(stats?.summary.total_tokens || 0)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Input Tokens */}
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-green-100 dark:bg-green-900">
                <ArrowUp className="h-6 w-6 text-green-600 dark:text-green-400" />
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">{t("tokenUsage.inputTokens")}</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">
                  {formatTokens(stats?.summary.total_prompt_tokens || 0)}
                </p>
                <p className="text-xs text-gray-400">
                  {t("tokenUsage.fromModels").replace("{count}", String(stats?.summary.by_type ? aggregateByBaseModel(stats.summary.by_type).length : 0))}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Output Tokens */}
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-purple-100 dark:bg-purple-900">
                <ArrowDown className="h-6 w-6 text-purple-600 dark:text-purple-400" />
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">{t("tokenUsage.outputTokens")}</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">
                  {formatTokens(stats?.summary.total_response_tokens || 0)}
                </p>
                <p className="text-xs text-gray-400">
                  {t("tokenUsage.fromModels").replace("{count}", String(stats?.summary.by_type ? aggregateByBaseModel(stats.summary.by_type).length : 0))}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Estimated Cost Card */}
      <Card className="border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/30 dark:to-orange-950/30 dark:border-amber-800">
        <CardContent className="p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-500">
                <DollarSign className="h-7 w-7 text-white" />
              </div>
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">{t("tokenUsage.estimatedCost")}</p>
                <p className="text-3xl font-bold text-gray-900 dark:text-white">
                  {formatCost(calculateTotalCost(stats?.summary.by_type || []))}
                </p>
              </div>
            </div>
            <div className="text-sm text-gray-500 dark:text-gray-400 sm:text-right">
              <p>{t("tokenUsage.costCalculation")}</p>
              <p>{t("tokenUsage.priceSource")}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Stats Row */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gray-100 dark:bg-gray-800">
                <Calendar className="h-6 w-6 text-gray-600 dark:text-gray-400" />
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">{t("tokenUsage.statisticsDays")}</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">
                  {stats?.period.days || 0}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gray-100 dark:bg-gray-800">
                <TrendingUp className="h-6 w-6 text-gray-600 dark:text-gray-400" />
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">{t("tokenUsage.dailyAverage")}</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">
                  {stats && stats.period.days > 0
                    ? formatTokens(Math.round(stats.summary.total_tokens / stats.period.days))
                    : "0"}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gray-100 dark:bg-gray-800">
                <BarChart3 className="h-6 w-6 text-gray-600 dark:text-gray-400" />
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">{t("tokenUsage.activeDays")}</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">
                  {activeDays}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Usage by Model */}
      {stats?.summary.by_type && stats.summary.by_type.length > 0 && (() => {
        const aggregatedModels = aggregateByBaseModel(stats.summary.by_type);
        return (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Coins className="h-5 w-5" />
                {t("tokenUsage.byModel")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {aggregatedModels.map((item) => {
                  const pricing = getPricing(item.base_model);
                  const itemCost = calculateCost(
                    item.total_prompt_tokens,
                    item.total_response_tokens,
                    item.base_model
                  );
                  return (
                    <div key={item.base_model} className="rounded-lg bg-gray-50 dark:bg-gray-800 p-4">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-3">
                          <div className="h-3 w-3 rounded-full bg-blue-500" />
                          <span className="font-medium text-gray-900 dark:text-white">
                            {pricing.name}
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="font-bold text-amber-600 dark:text-amber-400">
                            {formatCost(itemCost)}
                          </span>
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-sm">
                        <div>
                          <span className="text-gray-500">{t("tokenUsage.total")}: </span>
                          <span className="font-mono text-gray-900 dark:text-white">{formatTokens(item.total_tokens)}</span>
                        </div>
                        <div>
                          <span className="text-green-600 dark:text-green-400">↑ </span>
                          <span className="font-mono text-gray-900 dark:text-white">{formatTokens(item.total_prompt_tokens)}</span>
                        </div>
                        <div>
                          <span className="text-purple-600 dark:text-purple-400">↓ </span>
                          <span className="font-mono text-gray-900 dark:text-white">{formatTokens(item.total_response_tokens)}</span>
                        </div>
                      </div>
                      <div className="mt-2 text-xs text-gray-400">
                        {t("tokenUsage.pricing").replace("${input}", String(pricing.input)).replace("${output}", String(pricing.output))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        );
      })()}

      {/* Daily Chart - Always show 30 days */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5" />
            {t("tokenUsage.dailyTrend")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {/* Fixed 30-day bar chart */}
            <div className="flex gap-[2px] h-48">
              {chartData.map((item) => (
                <div
                  key={item.date}
                  className="flex-1 h-full flex items-end group"
                  title={`${item.date}: ${formatTokens(item.tokens)} tokens`}
                >
                  <div
                    className={`w-full rounded-t transition-all ${
                      item.tokens > 0
                        ? "bg-blue-500 hover:bg-blue-600"
                        : "bg-gray-200 dark:bg-gray-700"
                    }`}
                    style={{
                      height: item.tokens > 0 ? `${(item.tokens / maxTokens) * 100}%` : "2px",
                      minHeight: "2px",
                    }}
                  />
                </div>
              ))}
            </div>

            {/* Legend */}
            <div className="flex justify-between text-sm text-gray-500">
              <span>{formatDate(chartData[0]?.date || "")}</span>
              <span>{formatDate(chartData[chartData.length - 1]?.date || "")}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Daily Details Table */}
      {activeDays > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              {t("tokenUsage.dailyDetails")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-200 dark:border-gray-700">
                    <th className="py-3 text-left text-sm font-medium text-gray-500">{t("tokenUsage.date")}</th>
                    <th className="py-3 text-right text-sm font-medium text-gray-500">Tokens</th>
                    <th className="py-3 text-right text-sm font-medium text-gray-500">{t("tokenUsage.sessions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {[...chartData].reverse().filter(item => item.tokens > 0).slice(0, 30).map((item) => (
                    <tr
                      key={item.date}
                      className="border-b border-gray-100 dark:border-gray-800"
                    >
                      <td className="py-3 text-gray-900 dark:text-white">{item.date}</td>
                      <td className="py-3 text-right font-mono text-gray-900 dark:text-white">
                        {formatTokens(item.tokens)}
                      </td>
                      <td className="py-3 text-right text-gray-600 dark:text-gray-400">
                        {item.sessions}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
