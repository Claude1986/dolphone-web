"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  getPublicAlbums,
  Album,
  getLocalizedAlbum,
} from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage, useTranslation } from "@/contexts/LanguageContext";
import { Button } from "@/components/ui/button";
import { ChevronDown, Loader2, BookOpen, Heart, Play } from "lucide-react";

const INITIAL_ALBUMS_LIMIT = 6;
const LOAD_MORE_LIMIT = 6;

function AlbumCard({
  album,
  locale,
  onStartConversation,
  texts,
}: {
  album: Album;
  locale: string;
  onStartConversation: (album: Album) => void;
  texts: {
    startLearning: string;
    lessons: string;
  };
}) {
  const localized = getLocalizedAlbum({
    ...album,
    translations: album.translations ?? null,
  }, locale);

  return (
    <div
      onClick={() => onStartConversation(album)}
      className="group relative cursor-pointer overflow-hidden rounded-xl aspect-[4/3] transition-all hover:shadow-xl hover:scale-[1.02]"
    >
      {/* Full Background Image */}
      <div className="absolute inset-0 bg-gradient-to-br from-blue-100 to-purple-100 dark:from-blue-900/30 dark:to-purple-900/30">
        {album.cover_image_url ? (
          <img
            src={album.cover_image_url}
            alt={localized.title}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full items-center justify-center">
            <BookOpen className="h-16 w-16 text-blue-400 dark:text-blue-600 opacity-50" />
          </div>
        )}
      </div>

      {/* Hover overlay */}
      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors" />

      {/* Frosted glass bottom section */}
      <div className="absolute bottom-0 left-0 right-0 backdrop-blur-md bg-white/70 dark:bg-black/50 p-3">
        <h4 className="font-semibold text-gray-900 dark:text-white line-clamp-1 text-sm">
          {localized.title}
        </h4>
        <div className="mt-1 flex items-center justify-between">
          <span className="text-xs text-gray-600 dark:text-gray-300 line-clamp-1">
            {album.persona_name || localized.description}
          </span>
          <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
            <span className="flex items-center gap-0.5">
              <BookOpen className="h-3 w-3" />
              {album.lesson_count}
            </span>
            <span className="flex items-center gap-0.5">
              <Heart className="h-3 w-3" />
              {album.favorite_count}
            </span>
          </div>
        </div>
      </div>

      {/* Hover action button */}
      <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
        <div className="flex items-center gap-2 rounded-full bg-white/90 dark:bg-gray-900/90 px-4 py-2 text-sm font-medium text-gray-900 dark:text-white shadow-lg">
          <Play className="h-4 w-4" />
          {texts.startLearning}
        </div>
      </div>
    </div>
  );
}

export function AlbumsSection() {
  const router = useRouter();
  const { user } = useAuth();
  const { locale } = useLanguage();
  const { t } = useTranslation();
  const [albums, setAlbums] = useState<Album[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [offset, setOffset] = useState(0);

  // i18n texts for child components
  const texts = {
    startLearning: t("albums.startLearning"),
    lessons: t("albums.lessons"),
    loadMore: t("home.loadMore"),
    showMore: t("home.showMore"),
    remaining: t("home.remaining"),
    loading: t("common.loading"),
  };

  // Handle clicking on an album - navigate to public album page
  const handleStartConversation = useCallback(
    (album: Album) => {
      // Navigate to public album page (no login required to view)
      router.push(`/albums/${album.id}`);
    },
    [router]
  );

  // Fetch initial albums
  useEffect(() => {
    async function fetchAlbums() {
      setLoading(true);
      setError(null);

      const result = await getPublicAlbums({
        limit: INITIAL_ALBUMS_LIMIT,
        offset: 0,
      });

      if (result.error) {
        setError(result.message || result.error);
        setLoading(false);
        return;
      }

      if (result.data) {
        setAlbums(result.data.albums);
        setTotal(result.data.total);
        setOffset(result.data.albums.length);
      }

      setLoading(false);
    }

    fetchAlbums();
  }, []);

  // Load more albums
  const handleLoadMore = useCallback(async () => {
    setLoadingMore(true);

    const result = await getPublicAlbums({
      limit: LOAD_MORE_LIMIT,
      offset,
    });

    if (result.error) {
      setLoadingMore(false);
      return;
    }

    if (result.data) {
      setAlbums((prev) => [...prev, ...result.data!.albums]);
      setOffset((prev) => prev + result.data!.albums.length);
    }

    setLoadingMore(false);
  }, [offset]);

  const hasMore = albums.length < total;
  const remainingCount = total - albums.length;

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

  if (albums.length === 0) {
    return null;
  }

  return (
    <section className="py-12 lg:py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Header with Load More */}
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white sm:text-3xl">
              {t("home.exploreAlbums")}
            </h2>
            <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
              {t("home.exploreAlbumsSubtitle")}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {/* Load More Button */}
            {hasMore && (
              <button
                onClick={handleLoadMore}
                disabled={loadingMore}
                className="text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 font-medium flex items-center gap-1 disabled:opacity-50"
              >
                {loadingMore ? (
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
            {/* View All Link */}
            {user && (
              <Link href="/dashboard/albums" className="text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300">
                {t("dashboard.viewAll")} →
              </Link>
            )}
          </div>
        </div>

        {/* Albums Grid */}
        <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {albums.map((album) => (
            <AlbumCard
              key={album.id}
              album={album}
              locale={locale}
              onStartConversation={handleStartConversation}
              texts={texts}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
