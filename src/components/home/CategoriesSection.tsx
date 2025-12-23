"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import {
  getCategories,
  getCategoryPersonas,
  Category,
  CategoryPersona,
} from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage, useTranslation } from "@/contexts/LanguageContext";
import { Button } from "@/components/ui/button";
import { ChevronDown, Loader2, MessageCircle } from "lucide-react";

const INITIAL_PERSONAS_LIMIT = 6;
const LOAD_MORE_LIMIT = 6;

interface CategoryWithState extends Category {
  loadedPersonas: CategoryPersona[];
  isExpanded: boolean;
  isLoading: boolean;
  currentOffset: number;
}

function PersonaCard({
  persona,
  onStartConversation,
  startChatText,
}: {
  persona: CategoryPersona;
  onStartConversation: (persona: CategoryPersona) => void;
  startChatText: string;
}) {
  return (
    <div
      onClick={() => onStartConversation(persona)}
      className="group relative cursor-pointer overflow-hidden rounded-xl aspect-[4/3] transition-all hover:shadow-xl hover:scale-[1.02]"
    >
      {/* Full Background Image */}
      <div className="absolute inset-0 bg-gradient-to-br from-blue-100 to-purple-100 dark:from-blue-900/30 dark:to-purple-900/30">
        {persona.image_url ? (
          <Image
            src={persona.image_url}
            alt={persona.name}
            fill
            className="object-cover"
            unoptimized
          />
        ) : (
          <div className="flex h-full items-center justify-center text-6xl">
            {persona.icon || "🤖"}
          </div>
        )}
      </div>

      {/* Hover overlay */}
      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors" />

      {/* Frosted glass bottom section */}
      <div className="absolute bottom-0 left-0 right-0 backdrop-blur-md bg-white/70 dark:bg-black/50 p-3">
        <h4 className="font-semibold text-gray-900 dark:text-white line-clamp-1 text-sm">
          {persona.name}
        </h4>
        <p className="mt-0.5 text-xs text-gray-600 dark:text-gray-300 line-clamp-1">
          {persona.description}
        </p>
      </div>

      {/* Hover action button */}
      <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
        <div className="flex items-center gap-2 rounded-full bg-white/90 dark:bg-gray-900/90 px-4 py-2 text-sm font-medium text-gray-900 dark:text-white shadow-lg">
          <MessageCircle className="h-4 w-4" />
          {startChatText}
        </div>
      </div>
    </div>
  );
}

function CategoryBlock({
  category,
  onLoadMore,
  onStartConversation,
  texts,
}: {
  category: CategoryWithState;
  onLoadMore: (categoryId: string) => void;
  onStartConversation: (persona: CategoryPersona) => void;
  texts: {
    startChat: string;
    loadMore: string;
    showMore: string;
    remaining: string;
    loading: string;
  };
}) {
  const hasMore =
    category.personas_total !== undefined &&
    category.loadedPersonas.length < category.personas_total;

  const remainingCount = category.personas_total! - category.loadedPersonas.length;

  return (
    <div className="space-y-3">
      {/* Category Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {category.icon && (
            <span className="text-xl">{category.icon}</span>
          )}
          <h3 className="text-lg font-bold text-gray-900 dark:text-white">
            {category.name}
          </h3>
          {category.personas_total !== undefined && category.personas_total > 0 && (
            <span className="text-xs text-gray-400">
              {category.loadedPersonas.length}/{category.personas_total}
            </span>
          )}
        </div>
        {/* Load More Button - inline with header */}
        {hasMore && (
          <button
            onClick={() => onLoadMore(category.id)}
            disabled={category.isLoading}
            className="text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 font-medium flex items-center gap-1 disabled:opacity-50"
          >
            {category.isLoading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                {texts.loading}
              </>
            ) : (
              <>
                {texts.showMore}
                <ChevronDown className="h-3.5 w-3.5" />
              </>
            )}
          </button>
        )}
      </div>

      {/* Personas Grid */}
      <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {category.loadedPersonas.map((persona) => (
          <PersonaCard
            key={persona.id}
            persona={persona}
            onStartConversation={onStartConversation}
            startChatText={texts.startChat}
          />
        ))}
      </div>
    </div>
  );
}

export function CategoriesSection() {
  const router = useRouter();
  const { user } = useAuth();
  const { locale } = useLanguage();
  const { t } = useTranslation();
  const [categories, setCategories] = useState<CategoryWithState[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // i18n texts for child components
  const texts = {
    startChat: t("home.startChat"),
    loadMore: t("home.loadMore"),
    showMore: t("home.showMore"),
    remaining: t("home.remaining"),
    loading: t("common.loading"),
  };

  // Handle starting a conversation with a persona
  const handleStartConversation = useCallback(
    (persona: CategoryPersona) => {
      if (!user) {
        router.push("/login");
        return;
      }
      // Navigate directly to task page with persona ID (same as explore page)
      router.push(`/conversation/start/task?id=${persona.id}&type=custom`);
    },
    [user, router]
  );

  // Fetch initial categories
  useEffect(() => {
    async function fetchCategories() {
      setLoading(true);
      setError(null);

      const result = await getCategories(locale, INITIAL_PERSONAS_LIMIT);

      if (result.error) {
        setError(result.message || result.error);
        setLoading(false);
        return;
      }

      if (result.data?.categories) {
        const categoriesWithState: CategoryWithState[] = result.data.categories.map(
          (cat) => ({
            ...cat,
            loadedPersonas: cat.personas,
            isExpanded: false,
            isLoading: false,
            currentOffset: cat.personas.length,
          })
        );
        setCategories(categoriesWithState);
      }

      setLoading(false);
    }

    fetchCategories();
  }, [locale]);

  // Load more personas for a category
  const handleLoadMore = useCallback(
    async (categoryId: string) => {
      setCategories((prev) =>
        prev.map((cat) =>
          cat.id === categoryId ? { ...cat, isLoading: true } : cat
        )
      );

      const category = categories.find((c) => c.id === categoryId);
      if (!category) return;

      const result = await getCategoryPersonas(categoryId, {
        lang: locale,
        limit: LOAD_MORE_LIMIT,
        offset: category.currentOffset,
      });

      if (result.error) {
        setCategories((prev) =>
          prev.map((cat) =>
            cat.id === categoryId ? { ...cat, isLoading: false } : cat
          )
        );
        return;
      }

      if (result.data) {
        setCategories((prev) =>
          prev.map((cat) =>
            cat.id === categoryId
              ? {
                  ...cat,
                  loadedPersonas: [...cat.loadedPersonas, ...result.data!.personas],
                  isExpanded: true,
                  isLoading: false,
                  currentOffset: cat.currentOffset + result.data!.personas.length,
                }
              : cat
          )
        );
      }
    },
    [categories, locale]
  );

  if (loading) {
    return (
      <section className="py-12 lg:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
          </div>
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="py-12 lg:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center text-red-500">{error}</div>
        </div>
      </section>
    );
  }

  if (categories.length === 0) {
    return null;
  }

  return (
    <section className="bg-gray-50 py-12 dark:bg-gray-900 lg:py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center mb-8">
          <h2 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white sm:text-3xl">
            {t("home.exploreTitle")}
          </h2>
          <p className="mt-2 text-base text-gray-600 dark:text-gray-400">
            {t("home.exploreSubtitle")}
          </p>
        </div>

        <div className="space-y-8">
          {categories.map((category) => (
            <CategoryBlock
              key={category.id}
              category={category}
              onLoadMore={handleLoadMore}
              onStartConversation={handleStartConversation}
              texts={texts}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
