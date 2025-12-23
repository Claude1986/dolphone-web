"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage, useTranslation } from "@/contexts/LanguageContext";
import { useApiKey } from "@/contexts/ApiKeyContext";
import { getSettings, updateSettings, updateMe, deleteAllRecordings } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import {
  User,
  Bell,
  Palette,
  Globe,
  Shield,
  Loader2,
  Check,
  Trash2,
  FolderCog,
  Key,
  Eye,
  EyeOff,
  Zap,
  ExternalLink,
  Coins,
  ShieldCheck,
  CloudOff,
  Cloud,
} from "lucide-react";
import Link from "next/link";
import type { Settings } from "@/types";
import { enabledLocales, localeNames, Locale } from "@/i18n";

export default function SettingsPage() {
  const { user, refreshUser } = useAuth();
  const { locale, setLocale } = useLanguage();
  const { t } = useTranslation();
  const { apiKey, hasOwnApiKey, setApiKey, clearApiKey, validateApiKey } = useApiKey();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [deletingRecordings, setDeletingRecordings] = useState(false);
  const [showDeleteRecordingsConfirm, setShowDeleteRecordingsConfirm] = useState(false);
  // API Key settings
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [showApiKey, setShowApiKey] = useState(false);
  const [apiKeyError, setApiKeyError] = useState("");

  useEffect(() => {
    async function fetchSettings() {
      try {
        const res = await getSettings();
        if (res.data) setSettings(res.data as Settings);
      } catch (error) {
        console.error("Error fetching settings:", error);
      } finally {
        setLoading(false);
      }
    }
    fetchSettings();
  }, []);

  useEffect(() => {
    if (user) {
      setDisplayName(user.display_name || "");
    }
  }, [user]);

  const handleUpdateProfile = async () => {
    setSaving(true);
    try {
      await updateMe({ display_name: displayName });
      await refreshUser();
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (error) {
      console.error("Error updating profile:", error);
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateSettings = async (
    key: keyof Settings,
    value: string | boolean
  ) => {
    if (!settings) return;

    const newSettings = { ...settings, [key]: value };
    setSettings(newSettings);

    try {
      await updateSettings({ [key]: value });
    } catch (error) {
      console.error("Error updating settings:", error);
      // Revert on error
      setSettings(settings);
    }
  };

  // Handle language change via LanguageContext
  const handleLanguageChange = async (newLocale: Locale) => {
    await setLocale(newLocale);
  };

  // Handle API key save
  const handleSaveApiKey = () => {
    setApiKeyError("");
    if (!apiKeyInput.trim()) {
      setApiKeyError(t("settings.apiKeyRequired"));
      return;
    }
    if (!validateApiKey(apiKeyInput.trim())) {
      setApiKeyError(t("settings.apiKeyInvalid"));
      return;
    }
    setApiKey(apiKeyInput.trim());
    setApiKeyInput("");
    setShowApiKey(false);
  };

  // Handle API key clear
  const handleClearApiKey = () => {
    clearApiKey();
    setApiKeyInput("");
    setApiKeyError("");
  };

  // Mask API key for display
  const maskApiKey = (key: string) => {
    if (!key) return "";
    if (key.length <= 8) return "****";
    return key.slice(0, 4) + "****" + key.slice(-4);
  };

  // Handle delete all recordings
  const handleDeleteAllRecordings = async () => {
    setDeletingRecordings(true);
    try {
      const result = await deleteAllRecordings();
      if (result.data) {
        alert(`Successfully deleted ${result.data.deletedCount} recording(s).`);
      }
      setShowDeleteRecordingsConfirm(false);
    } catch (error) {
      console.error("Error deleting recordings:", error);
      alert("Failed to delete recordings. Please try again.");
    } finally {
      setDeletingRecordings(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
          {t("settings.title")}
        </h1>
        <p className="text-gray-600 dark:text-gray-400">
          {t("settings.subtitle")}
        </p>
      </div>

      {/* Profile Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <User className="mr-2 h-5 w-5" />
            {t("settings.profile")}
          </CardTitle>
          <CardDescription>{t("settings.profileDesc")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center space-x-4">
            <Avatar
              src={user?.photo_url}
              alt={user?.display_name || user?.email || "User"}
              size="xl"
            />
            <div>
              <Button variant="outline" size="sm">
                {t("settings.changeAvatar")}
              </Button>
              <p className="mt-1 text-xs text-gray-500">
                {t("settings.avatarHint")}
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                {t("settings.displayName")}
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-800"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                {t("settings.email")}
              </label>
              <input
                type="email"
                value={user?.email || ""}
                disabled
                className="mt-1 block w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-gray-500 dark:border-gray-800 dark:bg-gray-900"
              />
              <p className="mt-1 text-xs text-gray-500">
                {t("settings.emailCannotChange")}
              </p>
            </div>
          </div>

          <Button onClick={handleUpdateProfile} disabled={saving}>
            {saving ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : saved ? (
              <Check className="mr-2 h-4 w-4" />
            ) : null}
            {saved ? t("settings.saved") : t("settings.saveChanges")}
          </Button>
        </CardContent>
      </Card>

      {/* Appearance */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <Palette className="mr-2 h-5 w-5" />
            {t("settings.appearance")}
          </CardTitle>
          <CardDescription>{t("settings.appearanceDesc")}</CardDescription>
        </CardHeader>
        <CardContent>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
              {t("settings.theme")}
            </label>
            <div className="mt-2 flex gap-2">
              {(["light", "dark", "system"] as const).map((theme) => (
                <button
                  key={theme}
                  onClick={() => handleUpdateSettings("theme", theme)}
                  className={`rounded-lg border px-4 py-2 text-sm font-medium transition-colors ${
                    settings?.theme === theme
                      ? "border-blue-500 bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400"
                      : "border-gray-200 hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-gray-800"
                  }`}
                >
                  {t(`settings.theme${theme.charAt(0).toUpperCase() + theme.slice(1)}`)}
                </button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Language */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <Globe className="mr-2 h-5 w-5" />
            {t("settings.language")}
          </CardTitle>
          <CardDescription>{t("settings.languageDesc")}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2">
            {enabledLocales.map((loc) => (
              <button
                key={loc}
                onClick={() => handleLanguageChange(loc)}
                className={`rounded-lg border px-4 py-2 text-sm font-medium transition-colors ${
                  locale === loc
                    ? "border-blue-500 bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400"
                    : "border-gray-200 hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-gray-800"
                }`}
              >
                {localeNames[loc]}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* API Key Configuration */}
      <Card className={hasOwnApiKey ? "border-green-200 dark:border-green-800" : ""}>
        <CardHeader>
          <CardTitle className="flex items-center">
            <Key className="mr-2 h-5 w-5" />
            {t("settings.apiKey")}
            {hasOwnApiKey && (
              <span className="ml-2 flex items-center gap-1 text-sm font-normal text-green-600 dark:text-green-400">
                <Zap className="h-4 w-4" />
                {t("settings.directMode")}
              </span>
            )}
          </CardTitle>
          <CardDescription>{t("settings.apiKeyDesc")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {hasOwnApiKey ? (
            // API Key configured - show status and option to clear
            <div className="space-y-4">
              <div className="flex items-center justify-between rounded-lg bg-green-50 dark:bg-green-950/30 p-4 border border-green-200 dark:border-green-800">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-green-100 dark:bg-green-900">
                    <Check className="h-5 w-5 text-green-600 dark:text-green-400" />
                  </div>
                  <div>
                    <p className="font-medium text-green-800 dark:text-green-200">
                      {t("settings.apiKeyConfigured")}
                    </p>
                    <p className="text-sm text-green-600 dark:text-green-400 font-mono">
                      {showApiKey ? apiKey : maskApiKey(apiKey || "")}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setShowApiKey(!showApiKey)}
                    className="p-2 text-green-600 hover:bg-green-100 dark:text-green-400 dark:hover:bg-green-900 rounded-lg transition-colors"
                    title={showApiKey ? t("settings.hideApiKey") : t("settings.showApiKey")}
                  >
                    {showApiKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <div className="rounded-lg bg-blue-50 dark:bg-blue-950/30 p-4 border border-blue-200 dark:border-blue-800">
                <p className="text-sm text-blue-800 dark:text-blue-200">
                  <Zap className="inline h-4 w-4 mr-1" />
                  {t("settings.directModeDesc")}
                </p>
              </div>
              <Button
                variant="outline"
                onClick={handleClearApiKey}
                className="text-red-600 border-red-300 hover:bg-red-50 dark:text-red-400 dark:border-red-800 dark:hover:bg-red-950"
              >
                <Trash2 className="mr-2 h-4 w-4" />
                {t("settings.clearApiKey")}
              </Button>
            </div>
          ) : (
            // No API Key - show benefits and input form
            <div className="space-y-4">
              {/* Benefits section */}
              <div className="rounded-xl bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-950/30 dark:to-indigo-950/30 p-5 border border-blue-200 dark:border-blue-800">
                <h4 className="font-semibold text-blue-900 dark:text-blue-100 mb-3">
                  {t("settings.apiKeyBenefitsTitle")}
                </h4>
                <div className="space-y-3">
                  <div className="flex items-start gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-green-100 dark:bg-green-900/50">
                      <ShieldCheck className="h-4 w-4 text-green-600 dark:text-green-400" />
                    </div>
                    <div>
                      <p className="font-medium text-gray-800 dark:text-gray-200 text-sm">
                        {t("settings.apiKeyBenefit1Title")}
                      </p>
                      <p className="text-xs text-gray-600 dark:text-gray-400 mt-0.5">
                        {t("settings.apiKeyBenefit1Desc")}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-100 dark:bg-amber-900/50">
                      <Coins className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                    </div>
                    <div>
                      <p className="font-medium text-gray-800 dark:text-gray-200 text-sm">
                        {t("settings.apiKeyBenefit2Title")}
                      </p>
                      <p className="text-xs text-gray-600 dark:text-gray-400 mt-0.5">
                        {t("settings.apiKeyBenefit2Desc")}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-lg bg-gray-50 dark:bg-gray-800/50 p-4 border border-gray-200 dark:border-gray-700">
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  {t("settings.apiKeyHint")}
                </p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Gemini API Key
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <input
                      type={showApiKey ? "text" : "password"}
                      value={apiKeyInput}
                      onChange={(e) => {
                        setApiKeyInput(e.target.value);
                        setApiKeyError("");
                      }}
                      placeholder="AIza..."
                      className="w-full rounded-lg border border-gray-300 px-3 py-2 pr-10 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-800"
                    />
                    <button
                      type="button"
                      onClick={() => setShowApiKey(!showApiKey)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                    >
                      {showApiKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  <Button onClick={handleSaveApiKey}>
                    {t("settings.saveApiKey")}
                  </Button>
                </div>
                {apiKeyError && (
                  <p className="mt-1 text-sm text-red-600 dark:text-red-400">{apiKeyError}</p>
                )}
              </div>
              <div className="text-sm text-gray-500 dark:text-gray-400">
                <a
                  href="https://aistudio.google.com/apikey"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
                >
                  <ExternalLink className="h-3 w-3" />
                  {t("settings.getApiKey")}
                </a>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Data Storage */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            {settings?.upload_recordings === false ? (
              <CloudOff className="mr-2 h-5 w-5 text-amber-500" />
            ) : (
              <Cloud className="mr-2 h-5 w-5" />
            )}
            {t("settings.dataStorage")}
          </CardTitle>
          <CardDescription>{t("settings.dataStorageDesc")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex-1 mr-4">
              <p className="font-medium text-gray-900 dark:text-white">
                {t("settings.uploadRecordings")}
              </p>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                {t("settings.uploadRecordingsDesc")}
              </p>
            </div>
            <button
              onClick={() =>
                handleUpdateSettings("upload_recordings", settings?.upload_recordings === false)
              }
              className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                settings?.upload_recordings !== false ? "bg-blue-600" : "bg-gray-200 dark:bg-gray-700"
              }`}
            >
              <span
                className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                  settings?.upload_recordings !== false ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>
          {/* Privacy tip when upload is disabled */}
          {settings?.upload_recordings === false && (
            <div className="rounded-lg bg-green-50 dark:bg-green-950/30 p-3 border border-green-200 dark:border-green-800">
              <p className="text-sm text-green-800 dark:text-green-200 flex items-start gap-2">
                <ShieldCheck className="h-4 w-4 mt-0.5 shrink-0" />
                {t("settings.uploadRecordingsPrivacyNote")}
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Notifications */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <Bell className="mr-2 h-5 w-5" />
            {t("settings.notifications")}
          </CardTitle>
          <CardDescription>
            {t("settings.notificationsDesc")}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-gray-900 dark:text-white">
                {t("settings.pushNotifications")}
              </p>
              <p className="text-sm text-gray-500">
                {t("settings.pushDesc")}
              </p>
            </div>
            <button
              onClick={() =>
                handleUpdateSettings("push_enabled", !settings?.push_enabled)
              }
              className={`relative h-6 w-11 rounded-full transition-colors ${
                settings?.push_enabled ? "bg-blue-600" : "bg-gray-200 dark:bg-gray-700"
              }`}
            >
              <span
                className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white transition-transform ${
                  settings?.push_enabled ? "translate-x-5" : ""
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-gray-900 dark:text-white">
                {t("settings.emailNotifications")}
              </p>
              <p className="text-sm text-gray-500">
                {t("settings.emailDesc")}
              </p>
            </div>
            <button
              onClick={() =>
                handleUpdateSettings("email_enabled", !settings?.email_enabled)
              }
              className={`relative h-6 w-11 rounded-full transition-colors ${
                settings?.email_enabled ? "bg-blue-600" : "bg-gray-200 dark:bg-gray-700"
              }`}
            >
              <span
                className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white transition-transform ${
                  settings?.email_enabled ? "translate-x-5" : ""
                }`}
              />
            </button>
          </div>
        </CardContent>
      </Card>

      {/* Privacy & Security */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <Shield className="mr-2 h-5 w-5" />
            {t("settings.privacy")}
          </CardTitle>
          <CardDescription>{t("settings.privacyDesc")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Button variant="outline">{t("settings.exportData")}</Button>
            <p className="mt-1 text-xs text-gray-500">
              {t("settings.exportDataDesc")}
            </p>
          </div>
          <div className="border-t border-gray-200 pt-4 dark:border-gray-800">
            <Button
              variant="outline"
              className="text-red-600 border-red-300 hover:bg-red-50 dark:text-red-400 dark:border-red-800 dark:hover:bg-red-950"
              onClick={() => setShowDeleteRecordingsConfirm(true)}
            >
              <Trash2 className="mr-2 h-4 w-4" />
              删除所有录音
            </Button>
            <p className="mt-1 text-xs text-gray-500">
              删除您账号下的所有录音文件。此操作不可逆。
            </p>
          </div>
          <div className="border-t border-gray-200 pt-4 dark:border-gray-800">
            <Button variant="destructive">{t("settings.deleteAccount")}</Button>
            <p className="mt-1 text-xs text-gray-500">
              {t("settings.deleteAccountDesc")}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Admin Section - Only visible to admin */}
      {user?.id === "jSSLLD7QRCR3rufJ4zQl0rG9ftg2" && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <FolderCog className="mr-2 h-5 w-5" />
              Admin Settings
            </CardTitle>
            <CardDescription>Administrative tools and settings</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Link href="/dashboard/settings/categories">
                <Button variant="outline">
                  <FolderCog className="mr-2 h-4 w-4" />
                  Manage Categories
                </Button>
              </Link>
              <p className="mt-1 text-xs text-gray-500">
                Manage homepage categories and organize personas
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Delete Recordings Confirmation Modal */}
      {showDeleteRecordingsConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <Card className="w-full max-w-md mx-4">
            <CardHeader>
              <CardTitle className="text-red-600 dark:text-red-400">删除所有录音</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-gray-600 dark:text-gray-400">
                确定要删除您账号下的所有录音文件吗？此操作不可逆，删除后将无法恢复。
              </p>
              <div className="flex justify-end gap-3">
                <Button
                  variant="outline"
                  onClick={() => setShowDeleteRecordingsConfirm(false)}
                  disabled={deletingRecordings}
                >
                  取消
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleDeleteAllRecordings}
                  disabled={deletingRecordings}
                >
                  {deletingRecordings ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      删除中...
                    </>
                  ) : (
                    <>
                      <Trash2 className="mr-2 h-4 w-4" />
                      确认删除
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
