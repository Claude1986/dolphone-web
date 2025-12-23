"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { getSubscription, getUsage } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { formatDuration, formatDate } from "@/lib/utils";
import { Crown, Check, Zap, Clock, CreditCard, Loader2 } from "lucide-react";
import type { Subscription, Usage } from "@/types";

const plans = [
  {
    name: "Free",
    price: "$0",
    period: "forever",
    features: [
      "30 minutes per month",
      "5 languages",
      "Basic AI conversations",
      "Community support",
    ],
    current: true,
  },
  {
    name: "Pro",
    price: "$9.99",
    period: "per month",
    features: [
      "10 hours per month",
      "50+ languages",
      "Advanced AI with memory",
      "Custom personas",
      "Export transcripts",
      "Priority support",
    ],
    current: false,
    highlight: true,
  },
];

export default function SubscriptionPage() {
  const { user } = useAuth();
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchData() {
      try {
        const [subRes, usageRes] = await Promise.all([
          getSubscription(),
          getUsage(),
        ]);
        if (subRes.data) setSubscription(subRes.data as Subscription);
        if (usageRes.data) setUsage(usageRes.data as Usage);
      } catch (error) {
        console.error("Error fetching subscription:", error);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  const isPro = user?.is_pro || subscription?.is_pro;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
          Subscription
        </h1>
        <p className="text-gray-600 dark:text-gray-400">
          Manage your subscription and view usage
        </p>
      </div>

      {/* Current Plan */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <CreditCard className="mr-2 h-5 w-5" />
            Current Plan
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center space-x-4">
              <div
                className={`flex h-14 w-14 items-center justify-center rounded-xl ${
                  isPro
                    ? "bg-gradient-to-br from-amber-400 to-orange-500"
                    : "bg-gray-100 dark:bg-gray-800"
                }`}
              >
                <Crown
                  className={`h-7 w-7 ${isPro ? "text-white" : "text-gray-400"}`}
                />
              </div>
              <div>
                <div className="flex items-center space-x-2">
                  <h3 className="text-xl font-bold text-gray-900 dark:text-white">
                    {isPro ? "Pro Plan" : "Free Plan"}
                  </h3>
                  <Badge variant={isPro ? "pro" : "secondary"}>
                    {subscription?.status || "active"}
                  </Badge>
                </div>
                {subscription?.expires_at && (
                  <p className="text-sm text-gray-500">
                    {subscription.is_auto_renew
                      ? `Renews on ${formatDate(subscription.expires_at)}`
                      : `Expires on ${formatDate(subscription.expires_at)}`}
                  </p>
                )}
              </div>
            </div>
            {!isPro && (
              <Button className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600">
                <Zap className="mr-2 h-4 w-4" />
                Upgrade to Pro
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Usage */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <Clock className="mr-2 h-5 w-5" />
            Current Usage
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-600 dark:text-gray-400">
                Voice Chat Time
              </span>
              <span className="font-medium text-gray-900 dark:text-white">
                {usage ? formatDuration(usage.total_seconds) : "0m"} /{" "}
                {usage ? formatDuration(usage.limit_seconds) : "30m"}
              </span>
            </div>
            <Progress
              value={usage?.usage_percent || 0}
              max={100}
              className="mt-2"
              showLabel
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-lg bg-gray-50 p-4 dark:bg-gray-800">
              <div className="text-sm text-gray-500">Sessions</div>
              <div className="text-2xl font-bold text-gray-900 dark:text-white">
                {usage?.session_count || 0}
              </div>
            </div>
            <div className="rounded-lg bg-gray-50 p-4 dark:bg-gray-800">
              <div className="text-sm text-gray-500">Time Used</div>
              <div className="text-2xl font-bold text-gray-900 dark:text-white">
                {usage ? formatDuration(usage.total_seconds) : "0m"}
              </div>
            </div>
            <div className="rounded-lg bg-gray-50 p-4 dark:bg-gray-800">
              <div className="text-sm text-gray-500">Time Remaining</div>
              <div className="text-2xl font-bold text-gray-900 dark:text-white">
                {usage ? formatDuration(usage.remaining_seconds) : "30m"}
              </div>
            </div>
          </div>

          {usage && (
            <p className="text-sm text-gray-500">
              Billing cycle started on {formatDate(usage.cycle_start)}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Plans Comparison */}
      <div>
        <h2 className="mb-6 text-xl font-bold text-gray-900 dark:text-white">
          Compare Plans
        </h2>
        <div className="grid gap-6 lg:grid-cols-2">
          {plans.map((plan) => (
            <Card
              key={plan.name}
              className={
                plan.highlight
                  ? "border-blue-500 ring-2 ring-blue-500 ring-opacity-20"
                  : ""
              }
            >
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>{plan.name}</CardTitle>
                  {(plan.name === "Free" && !isPro) ||
                  (plan.name === "Pro" && isPro) ? (
                    <Badge variant="secondary">Current</Badge>
                  ) : null}
                </div>
                <div className="flex items-baseline">
                  <span className="text-3xl font-bold text-gray-900 dark:text-white">
                    {plan.price}
                  </span>
                  <span className="ml-2 text-gray-500">/{plan.period}</span>
                </div>
              </CardHeader>
              <CardContent>
                <ul className="space-y-3">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start">
                      <Check className="mr-3 h-5 w-5 shrink-0 text-green-500" />
                      <span className="text-gray-600 dark:text-gray-400">
                        {feature}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="mt-6">
                  {plan.name === "Pro" && !isPro ? (
                    <Button className="w-full bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600">
                      Upgrade to Pro
                    </Button>
                  ) : plan.name === "Pro" && isPro ? (
                    <Button variant="outline" className="w-full">
                      Manage Subscription
                    </Button>
                  ) : (
                    <Button variant="outline" className="w-full" disabled>
                      Current Plan
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
