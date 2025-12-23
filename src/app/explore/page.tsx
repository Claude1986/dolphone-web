"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Header } from "@/components/layout/Header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { getPublicPersonas, PublicPersona, getLocalizedPersona } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { useTranslation } from "@/contexts/LanguageContext";
import {
  Search,
  MessageSquare,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Sparkles,
  Users,
} from "lucide-react";

const ITEMS_PER_PAGE = 12;

export default function ExplorePage() {
  const router = useRouter();
  const { user } = useAuth();
  const { t, locale } = useTranslation();

  const [personas, setPersonas] = useState<PublicPersona[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const totalPages = Math.ceil(total / ITEMS_PER_PAGE);

  const fetchPersonas = useCallback(async () => {
    setLoading(true);
    setError(null);

    const result = await getPublicPersonas({
      search: search || undefined,
      limit: ITEMS_PER_PAGE,
      offset: page * ITEMS_PER_PAGE,
    });

    if (result.error) {
      setError(result.error);
      setPersonas([]);
      setTotal(0);
    } else if (result.data) {
      setPersonas(result.data.personas);
      setTotal(result.data.total);
    }

    setLoading(false);
  }, [search, page]);

  useEffect(() => {
    fetchPersonas();
  }, [fetchPersonas]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearch(searchInput);
    setPage(0);
  };

  const handleStartConversation = (persona: PublicPersona) => {
    if (!user) {
      router.push("/login");
      return;
    }
    // Navigate directly to task page with persona ID
    router.push(`/conversation/start/task?id=${persona.id}&type=custom`);
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
      <Header />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Header Section */}
        <div className="mb-8 text-center">
          <div className="mb-4 flex items-center justify-center gap-2">
            <Sparkles className="h-8 w-8 text-purple-500" />
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
              {t("explore.title")}
            </h1>
          </div>
          <p className="mx-auto max-w-2xl text-gray-600 dark:text-gray-400">
            {t("explore.subtitle")}
          </p>
        </div>

        {/* Search Bar */}
        <form onSubmit={handleSearch} className="mb-8">
          <div className="mx-auto flex max-w-xl gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder={t("explore.searchPlaceholder")}
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="w-full rounded-lg border border-gray-300 bg-white py-3 pl-10 pr-4 text-gray-900 placeholder-gray-500 focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-500/20 dark:border-gray-700 dark:bg-gray-900 dark:text-white dark:placeholder-gray-400"
              />
            </div>
            <Button type="submit" className="px-6">
              {t("common.search")}
            </Button>
          </div>
        </form>

        {/* Results Info */}
        {!loading && (
          <div className="mb-6 flex items-center justify-between">
            <p className="text-sm text-gray-600 dark:text-gray-400">
              {total > 0 ? (
                <>
                  {t("common.showing")} {page * ITEMS_PER_PAGE + 1}-
                  {Math.min((page + 1) * ITEMS_PER_PAGE, total)} {t("common.of")} {total}
                </>
              ) : (
                t("explore.noPersonas")
              )}
              {search && (
                <span className="ml-2">
                  &quot;{search}&quot;
                  <button
                    onClick={() => {
                      setSearch("");
                      setSearchInput("");
                      setPage(0);
                    }}
                    className="ml-2 text-purple-600 hover:underline dark:text-purple-400"
                  >
                    {t("common.clear")}
                  </button>
                </span>
              )}
            </p>
          </div>
        )}

        {/* Loading State */}
        {loading && (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-purple-500" />
          </div>
        )}

        {/* Error State */}
        {error && !loading && (
          <div className="rounded-lg bg-red-50 p-6 text-center dark:bg-red-900/20">
            <p className="text-red-600 dark:text-red-400">{error}</p>
            <Button
              variant="outline"
              onClick={fetchPersonas}
              className="mt-4"
            >
              {t("common.tryAgain")}
            </Button>
          </div>
        )}

        {/* Empty State */}
        {!loading && !error && personas.length === 0 && (
          <div className="rounded-lg bg-white p-12 text-center shadow-sm dark:bg-gray-900">
            <Users className="mx-auto h-12 w-12 text-gray-400" />
            <h3 className="mt-4 text-lg font-medium text-gray-900 dark:text-white">
              {t("explore.noPersonas")}
            </h3>
            <p className="mt-2 text-gray-600 dark:text-gray-400">
              {search
                ? t("explore.adjustSearch")
                : t("explore.noPersonasHint")}
            </p>
            {user && (
              <Link href="/dashboard/personas/new">
                <Button className="mt-4">{t("explore.createOwn")}</Button>
              </Link>
            )}
          </div>
        )}

        {/* Personas Grid */}
        {!loading && !error && personas.length > 0 && (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {personas.map((persona) => {
              const localized = getLocalizedPersona(persona, locale);
              return (
              <div
                key={persona.id}
                className="group relative rounded-xl border border-gray-200 bg-white shadow-sm transition-all hover:border-purple-300 hover:shadow-md dark:border-gray-800 dark:bg-gray-900 dark:hover:border-purple-700 overflow-hidden"
              >
                {/* Cover Image */}
                {persona.image_url ? (
                  <div className="h-28 w-full overflow-hidden">
                    <img
                      src={persona.image_url}
                      alt={localized.name}
                      className="h-full w-full object-cover transition-transform group-hover:scale-105"
                    />
                  </div>
                ) : (
                  <div className="h-28 w-full bg-gradient-to-br from-purple-100 to-pink-100 dark:from-purple-900/30 dark:to-pink-900/30 flex items-center justify-center">
                    <span className="text-5xl opacity-50">{persona.icon}</span>
                  </div>
                )}
                <div className="p-6">
                {/* Icon & Name */}
                <div className="mb-4 flex items-start gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-purple-100 to-pink-100 text-2xl dark:from-purple-900/30 dark:to-pink-900/30">
                    {persona.icon}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate font-semibold text-gray-900 dark:text-white">
                      {localized.name}
                    </h3>
                    <div className="flex items-center gap-1.5 text-sm text-gray-500 dark:text-gray-400">
                      <Avatar
                        src={persona.owner_avatar}
                        alt={persona.owner_name}
                        size="sm"
                      />
                      <span className="truncate">{persona.owner_name}</span>
                    </div>
                  </div>
                </div>

                {/* Description */}
                <p className="mb-4 line-clamp-2 text-sm text-gray-600 dark:text-gray-400">
                  {localized.description || t("personas.noDescription")}
                </p>

                {/* Tags */}
                {localized.tags.length > 0 && (
                  <div className="mb-4 flex flex-wrap gap-1.5">
                    {localized.tags.slice(0, 3).map((tag) => (
                      <Badge key={tag} variant="secondary" className="text-xs">
                        {tag}
                      </Badge>
                    ))}
                    {localized.tags.length > 3 && (
                      <Badge variant="secondary" className="text-xs">
                        +{localized.tags.length - 3}
                      </Badge>
                    )}
                  </div>
                )}

                {/* Agent Mode Badge */}
                {persona.agent_mode === "actor-critic-planner" && (
                  <div className="mb-4">
                    <Badge className="bg-gradient-to-r from-purple-500 to-pink-500 text-white">
                      <Sparkles className="mr-1 h-3 w-3" />
                      {t("explore.acpMode")}
                    </Badge>
                  </div>
                )}

                {/* Action Button */}
                <Button
                  onClick={() => handleStartConversation(persona)}
                  className="w-full"
                  size="sm"
                >
                  <MessageSquare className="mr-2 h-4 w-4" />
                  {t("explore.startConversation")}
                </Button>
                </div>
              </div>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {!loading && !error && totalPages > 1 && (
          <div className="mt-8 flex items-center justify-center gap-4">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={page === 0}
            >
              <ChevronLeft className="mr-1 h-4 w-4" />
              {t("common.previous")}
            </Button>
            <span className="text-sm text-gray-600 dark:text-gray-400">
              {t("common.page")} {page + 1} {t("common.of")} {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              disabled={page >= totalPages - 1}
            >
              {t("common.next")}
              <ChevronRight className="ml-1 h-4 w-4" />
            </Button>
          </div>
        )}

        {/* CTA Section */}
        {!user && (
          <div className="mt-12 rounded-2xl bg-gradient-to-r from-purple-600 to-pink-600 p-8 text-center text-white">
            <h2 className="mb-2 text-2xl font-bold">{t("explore.ctaTitle")}</h2>
            <p className="mb-6 text-purple-100">
              {t("explore.ctaSubtitle")}
            </p>
            <Link href="/login">
              <Button variant="secondary" size="lg">
                {t("explore.ctaButton")}
              </Button>
            </Link>
          </div>
        )}
      </main>
    </div>
  );
}
