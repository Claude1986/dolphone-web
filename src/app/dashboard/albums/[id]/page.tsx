"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import { useRouter, useParams } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useTranslation } from "@/contexts/LanguageContext";
import {
  getAlbum,
  updateAlbum,
  deleteAlbum,
  removeLessonFromAlbum,
  reorderAlbumLessons,
  AlbumWithLessons,
  AlbumLesson,
  addFavorite,
  removeFavorite,
  copyAlbum,
  translateAlbum,
  AlbumTranslations,
  uploadImage,
} from "@/lib/api";

// Supported languages for translation
const SUPPORTED_LOCALES = [
  { code: 'en', name: 'English' },
  { code: 'zh', name: '中文' },
  { code: 'ja', name: '日本語' },
  { code: 'ko', name: '한국어' },
  { code: 'es', name: 'Español' },
  { code: 'fr', name: 'Français' },
  { code: 'de', name: 'Deutsch' },
];
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ArrowLeft,
  Edit,
  Trash2,
  Globe,
  Lock,
  BookOpen,
  Heart,
  HeartOff,
  GripVertical,
  Play,
  Save,
  X,
  Copy,
  Check,
  Languages,
  Loader2,
  Image as ImageIcon,
} from "lucide-react";

export default function AlbumDetailPage() {
  const router = useRouter();
  const params = useParams();
  const albumId = params.id as string;
  const { user, loading: authLoading } = useAuth();
  const { t } = useTranslation();
  const [album, setAlbum] = useState<AlbumWithLessons | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [copying, setCopying] = useState(false);

  // Edit form state
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editIsPublic, setEditIsPublic] = useState(false);

  // Translation state
  const [sourceLocale, setSourceLocale] = useState("en");
  const [translations, setTranslations] = useState<AlbumTranslations | null>(null);
  const [translating, setTranslating] = useState(false);

  // Image state
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);

  // Drag state for reordering
  const [draggedLesson, setDraggedLesson] = useState<string | null>(null);
  const [lessons, setLessons] = useState<AlbumLesson[]>([]);

  const fetchAlbum = useCallback(async () => {
    try {
      const result = await getAlbum(albumId);
      if (result.error) {
        setError(result.error);
        return;
      }
      if (result.data?.album) {
        setAlbum(result.data.album);
        setLessons(result.data.album.lessons);
        setEditTitle(result.data.album.title);
        setEditDescription(result.data.album.description || "");
        setEditIsPublic(result.data.album.is_public === 1);
        setSourceLocale(result.data.album.source_locale || "en");
        // Parse translations if it's a string
        if (result.data.album.translations) {
          const trans = typeof result.data.album.translations === 'string'
            ? JSON.parse(result.data.album.translations)
            : result.data.album.translations;
          setTranslations(trans);
        }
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
    fetchAlbum();
  }, [user, authLoading, router, fetchAlbum]);

  const handleTranslate = async () => {
    if (!editTitle.trim()) {
      setError("Title is required for translation");
      return;
    }

    setTranslating(true);
    setError(null);

    try {
      const targetLocales = SUPPORTED_LOCALES
        .map(l => l.code)
        .filter(code => code !== sourceLocale);

      const result = await translateAlbum({
        title: editTitle.trim(),
        description: editDescription.trim() || "",
        sourceLocale,
        targetLocales,
      });

      if (result.error) {
        setError(result.message || result.error);
        return;
      }

      if (result.data?.translations) {
        // Add source locale content to translations
        const allTranslations: AlbumTranslations = {
          ...result.data.translations,
          [sourceLocale]: {
            title: editTitle.trim(),
            description: editDescription.trim() || "",
          },
        };
        setTranslations(allTranslations);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setTranslating(false);
    }
  };

  // Handle image selection
  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith('image/')) {
        setError(t("albums.invalidImageType") || "Please select an image file");
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        setError(t("albums.imageTooLarge") || "Image size must be less than 5MB");
        return;
      }
      setImageFile(file);
      const previewUrl = URL.createObjectURL(file);
      setImagePreview(previewUrl);
    }
  };

  // Remove image
  const handleRemoveImage = () => {
    setImageFile(null);
    if (imagePreview) {
      URL.revokeObjectURL(imagePreview);
      setImagePreview(null);
    }
    if (imageInputRef.current) {
      imageInputRef.current.value = '';
    }
  };

  const handleSave = async () => {
    if (!album) return;
    setSaving(true);
    setError(null);

    try {
      // Upload image first if one was selected
      let coverImageUrl: string | undefined = undefined;
      if (imageFile) {
        setIsUploadingImage(true);
        const uploadResult = await uploadImage(imageFile, 'album');
        setIsUploadingImage(false);

        if (uploadResult.error) {
          throw new Error(uploadResult.message || uploadResult.error);
        }
        coverImageUrl = uploadResult.data?.imageUrl;
      }

      const result = await updateAlbum(albumId, {
        title: editTitle.trim(),
        description: editDescription.trim() || undefined,
        coverImageUrl,
        isPublic: editIsPublic,
        sourceLocale,
        translations: translations || undefined,
      });

      if (result.error) {
        setError(result.error);
        return;
      }

      // Clean up preview URL
      if (imagePreview) {
        URL.revokeObjectURL(imagePreview);
        setImagePreview(null);
      }
      setImageFile(null);

      setAlbum({
        ...album,
        title: editTitle.trim(),
        description: editDescription.trim() || null,
        cover_image_url: coverImageUrl || album.cover_image_url,
        is_public: editIsPublic ? 1 : 0,
      });
      setEditing(false);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
      setIsUploadingImage(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      const result = await deleteAlbum(albumId);
      if (result.error) {
        setError(result.error);
        return;
      }
      router.push("/dashboard/albums");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setDeleting(false);
    }
  };

  const handleRemoveLesson = async (lessonId: string) => {
    try {
      const result = await removeLessonFromAlbum(albumId, lessonId);
      if (result.error) {
        setError(result.error);
        return;
      }
      setLessons((prev) => prev.filter((l) => l.id !== lessonId));
      if (album) {
        setAlbum({ ...album, lesson_count: album.lesson_count - 1 });
      }
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleDragStart = (lessonId: string) => {
    setDraggedLesson(lessonId);
  };

  const handleDragOver = (e: React.DragEvent, targetId: string) => {
    e.preventDefault();
    if (!draggedLesson || draggedLesson === targetId) return;

    const draggedIndex = lessons.findIndex((l) => l.id === draggedLesson);
    const targetIndex = lessons.findIndex((l) => l.id === targetId);

    if (draggedIndex === -1 || targetIndex === -1) return;

    const newLessons = [...lessons];
    const [removed] = newLessons.splice(draggedIndex, 1);
    newLessons.splice(targetIndex, 0, removed);
    setLessons(newLessons);
  };

  const handleDragEnd = async () => {
    if (!draggedLesson) return;
    setDraggedLesson(null);

    // Save new order to backend
    const lessonIds = lessons.map((l) => l.id);
    try {
      await reorderAlbumLessons(albumId, lessonIds);
    } catch (err) {
      console.error("Failed to save order:", err);
    }
  };

  const handleToggleFavorite = async () => {
    if (!album) return;
    try {
      if (album.is_favorited) {
        await removeFavorite("album", albumId);
        setAlbum({ ...album, is_favorited: false, favorite_count: album.favorite_count - 1 });
      } else {
        await addFavorite("album", albumId);
        setAlbum({ ...album, is_favorited: true, favorite_count: album.favorite_count + 1 });
      }
    } catch (err) {
      console.error("Failed to toggle favorite:", err);
    }
  };

  const handleCopy = async () => {
    setCopying(true);
    try {
      const result = await copyAlbum(albumId);
      if (result.error) {
        setError(result.error);
        return;
      }
      if (result.data?.album) {
        router.push(`/dashboard/albums/${result.data.album.id}`);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setCopying(false);
    }
  };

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
        <Link href="/dashboard/albums">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="mr-2 h-4 w-4" />
            {t("common.back")}
          </Button>
        </Link>
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-gray-500">Album not found</p>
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
          <Link href="/dashboard/albums">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="mr-2 h-4 w-4" />
              {t("common.back")}
            </Button>
          </Link>
        </div>
        <div className="flex items-center gap-2">
          {!album.is_owner && (
            <Button variant="outline" onClick={handleCopy} disabled={copying}>
              {copying ? (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-gray-400 border-t-transparent" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
              <span className="ml-2">{t("albums.copy")}</span>
            </Button>
          )}
          <Button
            variant="outline"
            onClick={handleToggleFavorite}
            className={album.is_favorited ? "text-red-500" : ""}
          >
            {album.is_favorited ? (
              <Heart className="h-4 w-4 fill-current" />
            ) : (
              <HeartOff className="h-4 w-4" />
            )}
          </Button>
          {album.is_owner && (
            <>
              {editing ? (
                <>
                  <Button variant="outline" onClick={() => setEditing(false)} disabled={saving || isUploadingImage}>
                    <X className="mr-2 h-4 w-4" />
                    {t("common.cancel")}
                  </Button>
                  <Button onClick={handleSave} disabled={saving || isUploadingImage}>
                    {isUploadingImage ? (
                      <>
                        <span className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                        {t("albums.uploadingImage")}
                      </>
                    ) : saving ? (
                      <>
                        <span className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                        {t("common.saving")}
                      </>
                    ) : (
                      <>
                        <Save className="mr-2 h-4 w-4" />
                        {t("common.save")}
                      </>
                    )}
                  </Button>
                </>
              ) : (
                <>
                  <Button variant="outline" onClick={() => setEditing(true)}>
                    <Edit className="mr-2 h-4 w-4" />
                    {t("common.edit")}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setShowDeleteConfirm(true)}
                    className="text-red-500 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </>
              )}
            </>
          )}
        </div>
      </div>

      {/* Error Display */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-600 dark:border-red-800 dark:bg-red-900/20 dark:text-red-400">
          {error}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <Card className="w-full max-w-md mx-4">
            <CardHeader>
              <CardTitle>{t("albums.deleteAlbum")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-gray-600 dark:text-gray-400">
                {t("albums.deleteConfirm")}
              </p>
              <div className="flex justify-end gap-3">
                <Button variant="outline" onClick={() => setShowDeleteConfirm(false)} disabled={deleting}>
                  {t("common.cancel")}
                </Button>
                <Button variant="destructive" onClick={handleDelete} disabled={deleting}>
                  {deleting ? (
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  ) : (
                    <Trash2 className="mr-2 h-4 w-4" />
                  )}
                  {t("common.delete")}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Album Info Card */}
      <Card>
        <CardContent className="p-6">
          {editing ? (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t("albums.titleLabel")}
                </label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t("albums.descriptionLabel")}
                </label>
                <textarea
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              {/* Cover Image */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t("albums.coverImage")}
                </label>
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageSelect}
                  className="hidden"
                />
                {imagePreview || album?.cover_image_url ? (
                  <div className="relative">
                    <img
                      src={imagePreview || album?.cover_image_url || ''}
                      alt="Cover preview"
                      className="w-full h-32 object-cover rounded-lg"
                    />
                    <div className="absolute top-2 right-2 flex gap-2">
                      <button
                        type="button"
                        onClick={() => imageInputRef.current?.click()}
                        className="p-1.5 bg-blue-500 text-white rounded-full hover:bg-blue-600 transition-colors"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      {imagePreview && (
                        <button
                          type="button"
                          onClick={handleRemoveImage}
                          className="p-1.5 bg-red-500 text-white rounded-full hover:bg-red-600 transition-colors"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => imageInputRef.current?.click()}
                    className="w-full py-6 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg text-gray-400 hover:text-gray-600 hover:border-gray-400 dark:hover:text-gray-300 dark:hover:border-gray-500 transition-colors flex flex-col items-center gap-2"
                  >
                    <ImageIcon className="w-6 h-6" />
                    <span className="text-sm">{t("albums.uploadCoverImage")}</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  id="editIsPublic"
                  checked={editIsPublic}
                  onChange={(e) => setEditIsPublic(e.target.checked)}
                  className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                <label htmlFor="editIsPublic" className="text-sm text-gray-700 dark:text-gray-300">
                  {t("albums.makePublic")}
                </label>
              </div>

              {/* Translation */}
              <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <Languages className="h-4 w-4 text-gray-500" />
                    <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                      {t("albums.sourceLanguage")}
                    </span>
                  </div>
                  <select
                    value={sourceLocale}
                    onChange={(e) => {
                      setSourceLocale(e.target.value);
                      setTranslations(null); // Reset translations when source changes
                    }}
                    className="px-2 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                  >
                    {SUPPORTED_LOCALES.map((locale) => (
                      <option key={locale.code} value={locale.code}>
                        {locale.name}
                      </option>
                    ))}
                  </select>
                </div>
                <p className="text-xs text-gray-500 mb-3">
                  {t("albums.translationHint")}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleTranslate}
                  disabled={translating || !editTitle.trim()}
                  className="w-full"
                >
                  {translating ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      {t("albums.translating")}
                    </>
                  ) : translations ? (
                    <>
                      <Check className="mr-2 h-4 w-4 text-green-500" />
                      {t("albums.translated")}
                    </>
                  ) : (
                    <>
                      <Languages className="mr-2 h-4 w-4" />
                      {t("albums.translate")}
                    </>
                  )}
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-6">
              {/* Cover Image */}
              <div className="w-32 h-32 flex-shrink-0 rounded-lg overflow-hidden bg-gradient-to-br from-blue-100 to-purple-100 dark:from-blue-900/30 dark:to-purple-900/30">
                {album.cover_image_url ? (
                  <img
                    src={album.cover_image_url}
                    alt={album.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <BookOpen className="h-12 w-12 text-blue-400 dark:text-blue-600 opacity-50" />
                  </div>
                )}
              </div>

              {/* Info */}
              <div className="flex-1">
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{album.title}</h1>
                {album.persona_name && (
                  <p className="text-sm text-gray-500 mt-1">{album.persona_name}</p>
                )}
                {album.description && (
                  <p className="text-gray-600 dark:text-gray-400 mt-2">{album.description}</p>
                )}
                <div className="flex items-center gap-4 mt-4">
                  <span className="flex items-center gap-1 text-sm text-gray-500">
                    <BookOpen className="h-4 w-4" />
                    {album.lesson_count} {t("albums.lessons")}
                  </span>
                  <span className="flex items-center gap-1 text-sm text-gray-500">
                    <Heart className="h-4 w-4" />
                    {album.favorite_count} {t("albums.favorites")}
                  </span>
                  {album.is_public ? (
                    <Badge variant="default">
                      <Globe className="mr-1 h-3 w-3" />
                      Public
                    </Badge>
                  ) : (
                    <Badge variant="secondary">
                      <Lock className="mr-1 h-3 w-3" />
                      Private
                    </Badge>
                  )}
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Lessons List */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>{t("albums.lessonsInAlbum")}</span>
            {album.is_owner && (
              <Link href={`/dashboard/albums/${albumId}/add-lesson`}>
                <Button size="sm">
                  {t("albums.addLesson")}
                </Button>
              </Link>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {lessons.length === 0 ? (
            <div className="py-8 text-center text-gray-500">
              <BookOpen className="mx-auto h-12 w-12 text-gray-300 dark:text-gray-700 mb-4" />
              <p>{t("albums.noLessons")}</p>
            </div>
          ) : (
            <div className="space-y-2">
              {lessons.map((lesson, index) => (
                <div
                  key={lesson.id}
                  draggable={album.is_owner}
                  onDragStart={() => handleDragStart(lesson.id)}
                  onDragOver={(e) => handleDragOver(e, lesson.id)}
                  onDragEnd={handleDragEnd}
                  className={`flex items-center gap-4 p-4 rounded-lg border ${
                    draggedLesson === lesson.id
                      ? "border-blue-500 bg-blue-50 dark:bg-blue-900/20"
                      : "border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800"
                  } ${album.is_owner ? "cursor-move" : ""}`}
                >
                  {album.is_owner && (
                    <GripVertical className="h-4 w-4 text-gray-400 flex-shrink-0" />
                  )}
                  <span className="text-sm text-gray-400 w-6">{index + 1}</span>
                  {lesson.image_url ? (
                    <img
                      src={lesson.image_url}
                      alt={lesson.title}
                      className="w-12 h-12 rounded object-cover flex-shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded bg-gray-100 dark:bg-gray-700 flex items-center justify-center flex-shrink-0">
                      <BookOpen className="h-6 w-6 text-gray-400" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <h4 className="font-medium text-gray-900 dark:text-white truncate">
                      {lesson.title}
                    </h4>
                    {lesson.description && (
                      <p className="text-sm text-gray-500 truncate">{lesson.description}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Link href={`/conversation/start/task?lessonId=${lesson.id}`}>
                      <Button size="sm" variant="outline">
                        <Play className="h-4 w-4" />
                      </Button>
                    </Link>
                    {album.is_owner && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleRemoveLesson(lesson.id)}
                        className="text-red-500 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
