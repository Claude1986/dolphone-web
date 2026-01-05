"use client";

import Link from "next/link";
import { useTranslation } from "@/contexts/LanguageContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Youtube, ArrowRight } from "lucide-react";

const tools = [
  {
    id: "youtube",
    icon: Youtube,
    titleKey: "tools.youtube.title",
    descriptionKey: "tools.youtube.description",
    href: "/dashboard/tools/youtube",
    color: "text-red-500",
    bgColor: "bg-red-50 dark:bg-red-950",
  },
];

export default function ToolsPage() {
  const { t } = useTranslation();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
          {t("tools.title")}
        </h1>
        <p className="mt-1 text-gray-500 dark:text-gray-400">
          {t("tools.subtitle")}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {tools.map((tool) => {
          const Icon = tool.icon;
          return (
            <Link key={tool.id} href={tool.href}>
              <Card className="group cursor-pointer transition-all hover:shadow-md hover:border-blue-200 dark:hover:border-blue-800">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div className={`rounded-lg p-2 ${tool.bgColor}`}>
                      <Icon className={`h-6 w-6 ${tool.color}`} />
                    </div>
                    <ArrowRight className="h-5 w-5 text-gray-400 transition-transform group-hover:translate-x-1" />
                  </div>
                </CardHeader>
                <CardContent>
                  <CardTitle className="text-lg">
                    {t(tool.titleKey)}
                  </CardTitle>
                  <CardDescription className="mt-1">
                    {t(tool.descriptionKey)}
                  </CardDescription>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
