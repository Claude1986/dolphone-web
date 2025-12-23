"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter, useParams } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useTranslation } from "@/contexts/LanguageContext";
import {
  getAlbum,
  getSavedLessonPlans,
  addLessonToAlbum,
  AlbumWithLessons,
  SavedLessonPlanSummary,
} from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ArrowLeft,
  BookOpen,
  Plus,
  Check,
  Loader2,
  Search,
} from "lucide-react";

export default function AddLessonPage() {
  const router = useRouter();
  const params = useParams();
  const albumId = params.id as string;
  const { user, loading: authLoading } = useAuth();
  const { t } = useTranslation();

  const [album, setAlbum] = useState<AlbumWithLessons | null>(null);
  const [lessonPlans, setLessonPlans] = useState<SavedLessonPlanSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [addedIds, setAddedIds] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState("");

  const fetchData = useCallback(async () => {
    try {
      // First fetch the album to get persona_id
      const albumResult = await getAlbum(albumId);
      if (albumResult.error) {
        setError(albumResult.error);
        return;
      }
      if (!albumResult.data?.album) {
        setError("Album not found");
        return;
      }

      const albumData = albumResult.data.album;
      setAlbum(albumData);

      // Get existing lesson IDs to mark them as already added
      const existingIds = new Set(albumData.lessons.map(l => l.id));
      setAddedIds(existingIds);

      // Fetch lesson plans for this persona
      const plansResult = await getSavedLessonPlans({
        personaId: albumData.persona_id,
        limit: 100
      });

      if (plansResult.data?.lessonPlans) {
        setLessonPlans(plansResult.data.lessonPlans);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [albumId]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.push("/login");
      return;
    }
    fetchData();
  }, [user, authLoading, router, fetchData]);

  const handleAddLesson = async (lessonId: string) => {
    setAddingId(lessonId);
    setError(null);

    try {
      const result = await addLessonToAlbum(albumId, lessonId);
      if (result.error) {
        setError(result.error);
        return;
      }

      // Mark as added
      setAddedIds(prev => new Set([...prev, lessonId]));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setAddingId(null);
    }
  };

  // Filter lesson plans by search query
  const filteredPlans = lessonPlans.filter(plan => {
    if (!searchQuery.trim()) return true;
    const query = searchQuery.toLowerCase();
    return (
      plan.title.toLowerCase().includes(query) ||
      plan.task_content?.toLowerCase().includes(query) ||
      plan.description?.toLowerCase().includes(query)
    );
  });

  if (authLoading || loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-48 animate-pulse rounded bg-gray-200 dark:bg-gray-800" />
        <div className="h-64 animate-pulse rounded-xl bg-gray-200 dark:bg-gray-800" />
      </div>
    );
  }

  if (!album) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Link href="/dashboard/albums">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="mr-2 h-4 w-4" />
              {t("common.back")}
            </Button>
          </Link>
        </div>
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-gray-500">{t("errors.notFound")}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href={`/dashboard/albums/${albumId}`}>
            <Button variant="ghost" size="sm">
              <ArrowLeft className="mr-2 h-4 w-4" />
              {t("common.back")}
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
              {t("albums.addLesson")}
            </h1>
            <p className="text-sm text-gray-500">
              {album.title} · {album.persona_name}
            </p>
          </div>
        </div>
      </div>

      {/* Error Display */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-600 dark:border-red-800 dark:bg-red-900/20 dark:text-red-400">
          {error}
        </div>
      )}

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={t("albums.searchLessons")}
          className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
      </div>

      {/* Lesson Plans List */}
      {filteredPlans.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <BookOpen className="mx-auto h-12 w-12 text-gray-300 dark:text-gray-700" />
            <p className="mt-4 text-gray-500 dark:text-gray-400">
              {searchQuery ? t("albums.noMatchingLessons") : t("albums.noLessonPlans")}
            </p>
            {!searchQuery && (
              <Link href={`/conversation/start/task?id=${album.persona_id}&type=custom`}>
                <Button className="mt-4">
                  <Plus className="mr-2 h-4 w-4" />
                  {t("albums.createLessonPlan")}
                </Button>
              </Link>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredPlans.map((plan) => {
            const isAdded = addedIds.has(plan.id);
            const isAdding = addingId === plan.id;

            return (
              <Card key={plan.id} className="relative overflow-hidden group">
                {/* Cover Image */}
                {plan.image_url ? (
                  <div className="h-32 w-full overflow-hidden">
                    <img
                      src={plan.image_url}
                      alt={plan.title}
                      className="h-full w-full object-cover transition-transform group-hover:scale-105"
                    />
                  </div>
                ) : (
                  <div className="h-32 w-full bg-gradient-to-br from-green-100 to-blue-100 dark:from-green-900/30 dark:to-blue-900/30 flex items-center justify-center">
                    <BookOpen className="h-12 w-12 text-green-400 dark:text-green-600 opacity-50" />
                  </div>
                )}
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-gray-900 dark:text-white truncate">
                        {plan.title}
                      </h3>
                      {plan.description && (
                        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400 line-clamp-2">
                          {plan.description}
                        </p>
                      )}
                      {!plan.description && plan.task_content && (
                        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400 line-clamp-2">
                          {plan.task_content}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Plan Type Badge */}
                  <div className="mt-3 flex items-center justify-between">
                    <Badge variant="secondary" className="text-xs">
                      {plan.plan_type === 'plan-execute' ? 'Plan-Execute' : 'ACP'}
                    </Badge>

                    {/* Add Button */}
                    <Button
                      size="sm"
                      variant={isAdded ? "outline" : "default"}
                      disabled={isAdded || isAdding}
                      onClick={() => handleAddLesson(plan.id)}
                    >
                      {isAdding ? (
                        <>
                          <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                          {t("albums.adding")}
                        </>
                      ) : isAdded ? (
                        <>
                          <Check className="mr-1 h-4 w-4" />
                          {t("albums.added")}
                        </>
                      ) : (
                        <>
                          <Plus className="mr-1 h-4 w-4" />
                          {t("albums.add")}
                        </>
                      )}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
