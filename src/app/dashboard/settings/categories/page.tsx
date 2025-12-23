"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useTranslation } from "@/contexts/LanguageContext";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  getPersonas,
  translateCategory,
  uploadImage,
  deleteImage,
  Category,
  Persona,
} from "@/lib/api";
import { locales, localeNames, Locale } from "@/i18n";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Loader2,
  Plus,
  Edit2,
  Trash2,
  GripVertical,
  Save,
  X,
  ChevronUp,
  ChevronDown,
  Globe,
  ImageIcon,
  Upload,
} from "lucide-react";
import Image from "next/image";

const ADMIN_USER_ID = "jSSLLD7QRCR3rufJ4zQl0rG9ftg2";

interface CategoryFormData {
  slug: string;
  translations: Record<string, { name: string; description: string }>;
  icon: string;
  image_url: string | null;
  persona_ids: string[];
  sort_order: number;
  is_active: boolean;
}

interface RawCategory extends Category {
  translations?: Record<string, { name: string; description: string }>;
  persona_ids?: string[];
  is_active?: boolean;
  image_url?: string | null;
}

export default function CategoriesManagementPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { t } = useTranslation();
  const { locale: currentLocale } = useLanguage();
  const [categories, setCategories] = useState<RawCategory[]>([]);
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingCategory, setEditingCategory] = useState<RawCategory | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [formData, setFormData] = useState<CategoryFormData>({
    slug: "",
    translations: { en: { name: "", description: "" } },
    icon: "",
    image_url: null,
    persona_ids: [],
    sort_order: 0,
    is_active: true,
  });

  // Translation state
  const [sourceLocale, setSourceLocale] = useState<Locale>(currentLocale as Locale);
  const [isTranslating, setIsTranslating] = useState(false);
  const [translationError, setTranslationError] = useState<string | null>(null);

  // Image upload state
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);

  // Check admin access
  useEffect(() => {
    if (!authLoading && user && user.id !== ADMIN_USER_ID) {
      router.push("/dashboard/settings");
    }
  }, [user, authLoading, router]);

  // Fetch categories and personas
  useEffect(() => {
    if (user?.id === ADMIN_USER_ID) {
      fetchData();
    }
  }, [user]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [categoriesRes, personasRes] = await Promise.all([
        getCategories(),
        getPersonas({ include_shared: true, limit: 1000 }),
      ]);
      if (categoriesRes.data?.categories) {
        setCategories(categoriesRes.data.categories as RawCategory[]);
      }
      if (personasRes.data?.personas) {
        setPersonas(personasRes.data.personas);
      }
    } catch (error) {
      console.error("Error fetching data:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = () => {
    setIsCreating(true);
    setEditingCategory(null);
    setFormData({
      slug: "",
      translations: { en: { name: "", description: "" } },
      icon: "",
      image_url: null,
      persona_ids: [],
      sort_order: categories.length,
      is_active: true,
    });
    setTranslationError(null);
    setImageError(null);
  };

  const handleEdit = (category: RawCategory) => {
    setEditingCategory(category);
    setIsCreating(false);
    setFormData({
      slug: category.slug,
      translations: category.translations || { en: { name: category.name, description: category.description } },
      icon: category.icon,
      image_url: category.image_url || null,
      persona_ids: category.persona_ids || category.personas?.map(p => p.id) || [],
      sort_order: category.sort_order,
      is_active: category.is_active !== false,
    });
    setTranslationError(null);
    setImageError(null);
  };

  const handleSave = async () => {
    if (!formData.slug || !formData.translations.en?.name) {
      alert("Slug and English name are required");
      return;
    }

    setSaving(true);
    try {
      if (isCreating) {
        await createCategory({
          slug: formData.slug,
          translations: formData.translations,
          icon: formData.icon,
          image_url: formData.image_url,
          persona_ids: formData.persona_ids,
          sort_order: formData.sort_order,
          is_active: formData.is_active,
        });
      } else if (editingCategory) {
        await updateCategory(editingCategory.id, {
          slug: formData.slug,
          translations: formData.translations,
          icon: formData.icon,
          image_url: formData.image_url,
          persona_ids: formData.persona_ids,
          sort_order: formData.sort_order,
          is_active: formData.is_active,
        });
      }
      await fetchData();
      setIsCreating(false);
      setEditingCategory(null);
    } catch (error) {
      console.error("Error saving category:", error);
      alert("Failed to save category");
    } finally {
      setSaving(false);
    }
  };

  // Handle image upload
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      setImageError("Image must be less than 5MB");
      return;
    }

    // Validate file type
    if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)) {
      setImageError("Only JPEG, PNG, WebP, and GIF images are allowed");
      return;
    }

    setIsUploadingImage(true);
    setImageError(null);

    try {
      const result = await uploadImage(file, "category");
      if (result.error) {
        setImageError(result.message || result.error);
        return;
      }
      if (result.data?.imageUrl) {
        setFormData(prev => ({ ...prev, image_url: result.data!.imageUrl }));
      }
    } catch (err) {
      setImageError((err as Error).message);
    } finally {
      setIsUploadingImage(false);
      // Reset file input
      e.target.value = "";
    }
  };

  // Handle image removal
  const handleRemoveImage = async () => {
    if (!formData.image_url) return;

    // Extract key from URL (format: /api/images/key)
    const keyMatch = formData.image_url.match(/\/api\/images\/(.+)$/);
    if (keyMatch) {
      try {
        await deleteImage(keyMatch[1]);
      } catch (err) {
        console.error("Error deleting image:", err);
      }
    }

    setFormData(prev => ({ ...prev, image_url: null }));
  };

  const handleDelete = async (categoryId: string) => {
    if (!confirm("Are you sure you want to delete this category?")) return;

    try {
      await deleteCategory(categoryId);
      await fetchData();
    } catch (error) {
      console.error("Error deleting category:", error);
      alert("Failed to delete category");
    }
  };

  const handleCancel = () => {
    setIsCreating(false);
    setEditingCategory(null);
    setTranslationError(null);
  };

  const updateTranslation = (lang: string, field: "name" | "description", value: string) => {
    setFormData(prev => ({
      ...prev,
      translations: {
        ...prev.translations,
        [lang]: {
          ...prev.translations[lang],
          [field]: value,
        },
      },
    }));
  };

  // Handle translation using LLM
  const handleTranslate = async () => {
    const sourceTrans = formData.translations[sourceLocale];
    if (!sourceTrans?.name?.trim()) {
      setTranslationError(`Please fill in the name for ${localeNames[sourceLocale]} first`);
      return;
    }

    setIsTranslating(true);
    setTranslationError(null);

    try {
      const targetLocales = locales.filter((loc) => loc !== sourceLocale);

      const result = await translateCategory({
        name: sourceTrans.name.trim(),
        description: sourceTrans.description?.trim() || "",
        sourceLocale,
        targetLocales,
      });

      if (result.error) {
        setTranslationError(result.message || result.error);
        return;
      }

      if (result.data?.translations) {
        // Merge translations with existing, keeping source locale
        setFormData(prev => ({
          ...prev,
          translations: {
            ...prev.translations,
            ...result.data!.translations,
            [sourceLocale]: sourceTrans, // Keep the source unchanged
          },
        }));
      }
    } catch (err) {
      setTranslationError((err as Error).message);
    } finally {
      setIsTranslating(false);
    }
  };

  const togglePersona = (personaId: string) => {
    setFormData(prev => ({
      ...prev,
      persona_ids: prev.persona_ids.includes(personaId)
        ? prev.persona_ids.filter(id => id !== personaId)
        : [...prev.persona_ids, personaId],
    }));
  };

  const movePersona = (personaId: string, direction: "up" | "down") => {
    const index = formData.persona_ids.indexOf(personaId);
    if (index === -1) return;

    const newIndex = direction === "up" ? index - 1 : index + 1;
    if (newIndex < 0 || newIndex >= formData.persona_ids.length) return;

    const newIds = [...formData.persona_ids];
    [newIds[index], newIds[newIndex]] = [newIds[newIndex], newIds[index]];
    setFormData(prev => ({ ...prev, persona_ids: newIds }));
  };

  // Loading state
  if (authLoading || loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  // Access denied
  if (!user || user.id !== ADMIN_USER_ID) {
    return (
      <div className="flex items-center justify-center py-12">
        <p className="text-gray-500">Access denied. Admin only.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            Category Management
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            Manage homepage categories and their personas
          </p>
        </div>
        <Button onClick={handleCreate} disabled={isCreating || !!editingCategory}>
          <Plus className="mr-2 h-4 w-4" />
          Add Category
        </Button>
      </div>

      {/* Create/Edit Form */}
      {(isCreating || editingCategory) && (
        <Card>
          <CardHeader>
            <CardTitle>{isCreating ? "Create Category" : "Edit Category"}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Basic Info */}
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                  Slug *
                </label>
                <input
                  type="text"
                  value={formData.slug}
                  onChange={(e) => setFormData(prev => ({ ...prev, slug: e.target.value }))}
                  placeholder="e.g., voice-memos"
                  className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-800"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                  Icon (Emoji)
                </label>
                <input
                  type="text"
                  value={formData.icon}
                  onChange={(e) => setFormData(prev => ({ ...prev, icon: e.target.value }))}
                  placeholder="e.g., 🎙️"
                  className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-800"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                  Sort Order
                </label>
                <input
                  type="number"
                  value={formData.sort_order}
                  onChange={(e) => setFormData(prev => ({ ...prev, sort_order: parseInt(e.target.value) || 0 }))}
                  className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-800"
                />
              </div>
            </div>

            {/* Active Toggle */}
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="is_active"
                checked={formData.is_active}
                onChange={(e) => setFormData(prev => ({ ...prev, is_active: e.target.checked }))}
                className="h-4 w-4 rounded border-gray-300"
              />
              <label htmlFor="is_active" className="text-sm font-medium text-gray-700 dark:text-gray-300">
                Active (visible on homepage)
              </label>
            </div>

            {/* Category Image */}
            <div className="space-y-3">
              <h3 className="text-lg font-medium text-gray-900 dark:text-white flex items-center gap-2">
                <ImageIcon className="h-5 w-5" />
                Category Image
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Upload an image for this category (optional). Recommended size: 800x400px.
              </p>

              {imageError && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600 dark:border-red-800 dark:bg-red-900/20 dark:text-red-400">
                  {imageError}
                </div>
              )}

              {formData.image_url ? (
                <div className="relative inline-block">
                  <div className="relative w-64 h-32 rounded-lg overflow-hidden border border-gray-200 dark:border-gray-700">
                    <Image
                      src={formData.image_url}
                      alt="Category image"
                      fill
                      className="object-cover"
                      unoptimized
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleRemoveImage}
                    className="absolute -top-2 -right-2 p-1 bg-red-500 text-white rounded-full hover:bg-red-600"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <label className="flex flex-col items-center justify-center w-64 h-32 border-2 border-dashed border-gray-300 dark:border-gray-700 rounded-lg cursor-pointer hover:border-blue-500 dark:hover:border-blue-500 transition-colors">
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={handleImageUpload}
                    className="hidden"
                    disabled={isUploadingImage}
                  />
                  {isUploadingImage ? (
                    <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
                  ) : (
                    <>
                      <Upload className="h-8 w-8 text-gray-400" />
                      <span className="mt-2 text-sm text-gray-500">Click to upload</span>
                      <span className="text-xs text-gray-400">Max 5MB</span>
                    </>
                  )}
                </label>
              )}
            </div>

            {/* Translations Section */}
            <div className="space-y-4 p-4 border border-blue-200 dark:border-blue-800 rounded-lg bg-blue-50/50 dark:bg-blue-900/10">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-medium text-gray-900 dark:text-white flex items-center gap-2">
                  <Globe className="h-5 w-5" />
                  Multi-language Translations
                </h3>
                <div className="flex items-center gap-2">
                  <label className="text-sm text-gray-600 dark:text-gray-400">
                    Source:
                  </label>
                  <select
                    value={sourceLocale}
                    onChange={(e) => setSourceLocale(e.target.value as Locale)}
                    className="px-2 py-1 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-800 dark:border-gray-700 dark:text-white"
                  >
                    {locales.map((loc) => (
                      <option key={loc} value={loc}>
                        {localeNames[loc]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <p className="text-sm text-gray-600 dark:text-gray-400">
                Fill in the source language, then click &quot;Translate&quot; to auto-translate to all other languages.
              </p>

              {translationError && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600 dark:border-red-800 dark:bg-red-900/20 dark:text-red-400">
                  {translationError}
                </div>
              )}

              {/* Source Language Input */}
              <div className="border-2 border-blue-300 dark:border-blue-700 rounded-lg p-4 bg-white dark:bg-gray-800">
                <h4 className="font-medium text-blue-700 dark:text-blue-300 mb-3">
                  {localeNames[sourceLocale]} (Source)
                </h4>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-sm text-gray-600 dark:text-gray-400">Name *</label>
                    <input
                      type="text"
                      value={formData.translations[sourceLocale]?.name || ""}
                      onChange={(e) => updateTranslation(sourceLocale, "name", e.target.value)}
                      placeholder="Enter category name..."
                      className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-800"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-600 dark:text-gray-400">Description</label>
                    <input
                      type="text"
                      value={formData.translations[sourceLocale]?.description || ""}
                      onChange={(e) => updateTranslation(sourceLocale, "description", e.target.value)}
                      placeholder="Enter category description..."
                      className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-800"
                    />
                  </div>
                </div>
              </div>

              {/* Translate Button */}
              <Button
                type="button"
                variant="outline"
                onClick={handleTranslate}
                disabled={isTranslating || !formData.translations[sourceLocale]?.name?.trim()}
                className="w-full"
              >
                {isTranslating ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Translating to {locales.length - 1} languages...
                  </>
                ) : (
                  <>
                    <Globe className="mr-2 h-4 w-4" />
                    Translate to All Languages
                  </>
                )}
              </Button>

              {/* Other Languages - Collapsible */}
              <details className="mt-4">
                <summary className="cursor-pointer text-sm font-medium text-gray-700 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400">
                  View/Edit All Translations ({locales.length - 1} languages)
                </summary>
                <div className="mt-3 space-y-3 max-h-96 overflow-y-auto">
                  {locales
                    .filter((loc) => loc !== sourceLocale)
                    .map((loc) => (
                      <div key={loc} className="border rounded-lg p-3 dark:border-gray-700 bg-white dark:bg-gray-800">
                        <h4 className="font-medium text-gray-800 dark:text-gray-200 mb-2 text-sm">
                          {localeNames[loc]} ({loc})
                        </h4>
                        <div className="grid gap-2 sm:grid-cols-2">
                          <div>
                            <label className="block text-xs text-gray-500 dark:text-gray-400">Name</label>
                            <input
                              type="text"
                              value={formData.translations[loc]?.name || ""}
                              onChange={(e) => updateTranslation(loc, "name", e.target.value)}
                              className="mt-1 block w-full rounded-lg border border-gray-300 px-2 py-1.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-900"
                            />
                          </div>
                          <div>
                            <label className="block text-xs text-gray-500 dark:text-gray-400">Description</label>
                            <input
                              type="text"
                              value={formData.translations[loc]?.description || ""}
                              onChange={(e) => updateTranslation(loc, "description", e.target.value)}
                              className="mt-1 block w-full rounded-lg border border-gray-300 px-2 py-1.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-900"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                </div>
              </details>
            </div>

            {/* Persona Selection */}
            <div>
              <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-3">
                Personas ({formData.persona_ids.length} selected)
              </h3>

              {/* Selected Personas (ordered) */}
              {formData.persona_ids.length > 0 && (
                <div className="mb-4 p-3 bg-blue-50 dark:bg-blue-950 rounded-lg">
                  <p className="text-sm font-medium text-blue-700 dark:text-blue-300 mb-2">
                    Selected (drag to reorder):
                  </p>
                  <div className="space-y-1">
                    {formData.persona_ids.map((id, index) => {
                      const persona = personas.find(p => p.id === id);
                      if (!persona) return null;
                      return (
                        <div key={id} className="flex items-center gap-2 bg-white dark:bg-gray-800 rounded px-2 py-1">
                          <GripVertical className="h-4 w-4 text-gray-400" />
                          <span className="text-lg">{persona.icon || "✨"}</span>
                          <span className="flex-1 text-sm">{persona.name}</span>
                          <button
                            onClick={() => movePersona(id, "up")}
                            disabled={index === 0}
                            className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded disabled:opacity-30"
                          >
                            <ChevronUp className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => movePersona(id, "down")}
                            disabled={index === formData.persona_ids.length - 1}
                            className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded disabled:opacity-30"
                          >
                            <ChevronDown className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => togglePersona(id)}
                            className="p-1 hover:bg-red-100 dark:hover:bg-red-900 rounded text-red-600"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* All Personas */}
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 max-h-64 overflow-y-auto p-2 border rounded-lg dark:border-gray-700">
                {personas.filter(p => !formData.persona_ids.includes(p.id)).map((persona) => (
                  <button
                    key={persona.id}
                    onClick={() => togglePersona(persona.id)}
                    className="flex items-center gap-2 p-2 text-left rounded-lg border border-gray-200 hover:border-blue-500 hover:bg-blue-50 dark:border-gray-700 dark:hover:bg-blue-950"
                  >
                    <span className="text-lg">{persona.icon || "✨"}</span>
                    <span className="text-sm truncate">{persona.name}</span>
                    {persona.is_shared && (
                      <span className="text-xs bg-green-100 text-green-700 px-1 rounded dark:bg-green-900 dark:text-green-300">
                        shared
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Actions */}
            <div className="flex justify-end gap-3">
              <Button variant="outline" onClick={handleCancel}>
                Cancel
              </Button>
              <Button onClick={handleSave} disabled={saving}>
                {saving ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Save className="mr-2 h-4 w-4" />
                )}
                {isCreating ? "Create" : "Save Changes"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Categories List */}
      <Card>
        <CardHeader>
          <CardTitle>Categories</CardTitle>
        </CardHeader>
        <CardContent>
          {categories.length === 0 ? (
            <p className="text-gray-500 text-center py-8">
              No categories yet. Click &quot;Add Category&quot; to create one.
            </p>
          ) : (
            <div className="space-y-3">
              {categories.sort((a, b) => a.sort_order - b.sort_order).map((category) => (
                <div
                  key={category.id}
                  className="flex items-center gap-4 p-4 border rounded-lg dark:border-gray-700"
                >
                  <span className="text-2xl">{category.icon || "📁"}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-medium text-gray-900 dark:text-white">
                        {category.name}
                      </h3>
                      <span className="text-xs text-gray-500">({category.slug})</span>
                      {category.is_active === false && (
                        <span className="text-xs bg-gray-200 text-gray-600 px-1.5 rounded dark:bg-gray-700 dark:text-gray-400">
                          inactive
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-gray-500 truncate">
                      {category.description}
                    </p>
                    <p className="text-xs text-gray-400 mt-1">
                      {category.personas?.length || 0} personas • Sort order: {category.sort_order}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleEdit(category)}
                      disabled={isCreating || !!editingCategory}
                    >
                      <Edit2 className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleDelete(category.id)}
                      className="text-red-600 hover:bg-red-50 dark:hover:bg-red-950"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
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
