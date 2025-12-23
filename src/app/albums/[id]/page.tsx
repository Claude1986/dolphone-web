"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter, useParams } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage, useTranslation } from "@/contexts/LanguageContext";
import {
  getPublicAlbum,
  getAlbum,
  AlbumWithLessons,
  AlbumLesson,
  addFavorite,
  removeFavorite,
  copyAlbum,
  getLocalizedAlbum,
} from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  ArrowLeft,
  BookOpen,
  Heart,
  HeartOff,
  Loader2,
  Play,
  Copy,
  Check,
  User,
  Calendar,
} from "lucide-react";

export default function PublicAlbumPage() {
  const router = useRouter();
  const params = useParams();
  const albumId = params.id as string;
  const { user, loading: authLoading } = useAuth();
  const { locale } = useLanguage();
  const { t } = useTranslation();

  const [album, setAlbum] = useState<AlbumWithLessons | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isFavorited, setIsFavorited] = useState(false);
  const [favoriting, setFavoriting] = useState(false);
  const [copying, setCopying] = useState(false);
  const [copied, setCopied] = useState(false);

  const fetchAlbum = useCallback(async () => {
    try {
      // If user is logged in, use authenticated endpoint to get favorite status
      const result = user
        ? await getAlbum(albumId)
        : await getPublicAlbum(albumId);

      if (result.error) {
        setError(result.error);
        return;
      }

      if (result.data?.album) {
        setAlbum(result.data.album);
        setIsFavorited(result.data.album.is_favorited || false);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [albumId, user]);

  useEffect(() => {
    if (!authLoading) {
      fetchAlbum();
    }
  }, [fetchAlbum, authLoading]);

  const handleFavorite = async () => {
    if (!user) {
      router.push("/login");
      return;
    }

    setFavoriting(true);
    try {
      if (isFavorited) {
        await removeFavorite("album", albumId);
        setIsFavorited(false);
      } else {
        await addFavorite("album", albumId);
        setIsFavorited(true);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setFavoriting(false);
    }
  };

  const handleCopy = async () => {
    if (!user) {
      router.push("/login");
      return;
    }

    setCopying(true);
    try {
      const result = await copyAlbum(albumId);
      if (result.error) {
        setError(result.error);
        return;
      }

      setCopied(true);
      setTimeout(() => {
        // Navigate to the new album
        if (result.data?.album?.id) {
          router.push(`/dashboard/albums/${result.data.album.id}`);
        }
      }, 1000);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setCopying(false);
    }
  };

  const handleStartLesson = (lesson: AlbumLesson) => {
    if (!user) {
      router.push("/login");
      return;
    }
    router.push(`/conversation/start/lesson?id=${lesson.id}`);
  };

  if (loading || authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
      </div>
    );
  }

  if (error || !album) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4">
        <p className="text-red-500">{error || "Album not found"}</p>
        <Button onClick={() => router.push("/")} variant="outline">
          <ArrowLeft className="mr-2 h-4 w-4" />
          {t("common.back")}
        </Button>
      </div>
    );
  }

  const localized = getLocalizedAlbum(
    {
      ...album,
      translations: album.translations ?? null,
    },
    locale
  );

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Header */}
      <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
        <div className="mx-auto max-w-5xl px-4 py-4 sm:px-6">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => router.back()}
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <h1 className="text-lg font-semibold text-gray-900 dark:text-white">
              {localized.title}
            </h1>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
        {/* Album Info Card */}
        <Card className="mb-6">
          <CardContent className="p-0">
            <div className="flex flex-col md:flex-row">
              {/* Cover Image */}
              <div className="md:w-1/3 aspect-[4/3] md:aspect-auto relative bg-gradient-to-br from-blue-100 to-purple-100 dark:from-blue-900/30 dark:to-purple-900/30">
                {album.cover_image_url ? (
                  <img
                    src={album.cover_image_url}
                    alt={localized.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <BookOpen className="h-16 w-16 text-blue-400 dark:text-blue-600 opacity-50" />
                  </div>
                )}
              </div>

              {/* Info */}
              <div className="flex-1 p-6">
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                  {localized.title}
                </h2>

                {localized.description && (
                  <p className="text-gray-600 dark:text-gray-400 mb-4">
                    {localized.description}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-4 text-sm text-gray-500 dark:text-gray-400 mb-4">
                  {album.persona_name && (
                    <span className="flex items-center gap-1">
                      <User className="h-4 w-4" />
                      {album.persona_name}
                    </span>
                  )}
                  <span className="flex items-center gap-1">
                    <BookOpen className="h-4 w-4" />
                    {album.lesson_count} {t("albums.lessons")}
                  </span>
                  <span className="flex items-center gap-1">
                    <Heart className="h-4 w-4" />
                    {album.favorite_count} {t("albums.favorites")}
                  </span>
                  {album.owner_name && (
                    <span className="flex items-center gap-1">
                      <Calendar className="h-4 w-4" />
                      {t("explore.by")} {album.owner_name}
                    </span>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap gap-3">
                  <Button
                    variant={isFavorited ? "default" : "outline"}
                    onClick={handleFavorite}
                    disabled={favoriting}
                  >
                    {favoriting ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : isFavorited ? (
                      <Heart className="mr-2 h-4 w-4 fill-current" />
                    ) : (
                      <HeartOff className="mr-2 h-4 w-4" />
                    )}
                    {isFavorited
                      ? t("albums.favorites")
                      : t("albums.favorites")}
                  </Button>

                  {!album.is_owner && (
                    <Button
                      variant="outline"
                      onClick={handleCopy}
                      disabled={copying || copied}
                    >
                      {copied ? (
                        <>
                          <Check className="mr-2 h-4 w-4 text-green-500" />
                          {t("albums.added")}
                        </>
                      ) : copying ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          {t("albums.adding")}
                        </>
                      ) : (
                        <>
                          <Copy className="mr-2 h-4 w-4" />
                          {t("albums.copy")}
                        </>
                      )}
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Lessons List */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BookOpen className="h-5 w-5" />
              {t("albums.lessonsInAlbum")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {album.lessons && album.lessons.length > 0 ? (
              <div className="space-y-3">
                {album.lessons.map((lesson, index) => (
                  <div
                    key={lesson.id}
                    className="group flex items-center gap-4 p-3 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer transition-colors"
                    onClick={() => handleStartLesson(lesson)}
                  >
                    {/* Lesson Number or Image */}
                    <div className="flex-shrink-0 w-12 h-12 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center overflow-hidden">
                      {lesson.image_url ? (
                        <img
                          src={lesson.image_url}
                          alt={lesson.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-lg font-bold text-blue-600 dark:text-blue-400">
                          {index + 1}
                        </span>
                      )}
                    </div>

                    {/* Lesson Info */}
                    <div className="flex-1 min-w-0">
                      <h4 className="font-medium text-gray-900 dark:text-white truncate">
                        {lesson.title}
                      </h4>
                      {lesson.description && (
                        <p className="text-sm text-gray-500 dark:text-gray-400 truncate">
                          {lesson.description}
                        </p>
                      )}
                    </div>

                    {/* Play Button */}
                    <div className="flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Button size="sm" variant="ghost">
                        <Play className="h-4 w-4 mr-1" />
                        {t("albums.startLearning")}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                <BookOpen className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p>{t("albums.noLessons")}</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
