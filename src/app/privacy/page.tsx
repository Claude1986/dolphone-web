import type { Metadata } from "next";
import Link from "next/link";
import { Shield, Database, Lock, Eye, Server, Trash2, Mail } from "lucide-react";

export const metadata: Metadata = {
  title: "Privacy Policy - Dolphone",
  description: "Dolphone Privacy Policy - How we protect your data",
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-50 to-white dark:from-gray-900 dark:to-gray-950">
      {/* Header */}
      <div className="bg-white/80 backdrop-blur-sm border-b border-gray-200 dark:bg-gray-950/80 dark:border-gray-800 sticky top-0 z-10">
        <div className="mx-auto max-w-4xl px-4 py-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="inline-flex items-center text-sm text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100 transition-colors"
          >
            <svg className="mr-2 h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Back to Home
          </Link>
        </div>
      </div>

      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        {/* Hero Section */}
        <div className="text-center mb-12">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-blue-100 dark:bg-blue-900/30 mb-6">
            <Shield className="w-8 h-8 text-blue-600 dark:text-blue-400" />
          </div>
          <h1 className="text-4xl font-bold text-gray-900 dark:text-white mb-4">Privacy Policy</h1>
          <p className="text-gray-500 dark:text-gray-400">Last updated: December 22, 2024</p>
        </div>

        {/* Key Points */}
        <div className="grid md:grid-cols-3 gap-6 mb-12">
          <div className="bg-white dark:bg-gray-800/50 rounded-2xl p-6 border border-gray-200 dark:border-gray-700 shadow-sm">
            <div className="w-10 h-10 rounded-xl bg-green-100 dark:bg-green-900/30 flex items-center justify-center mb-4">
              <Database className="w-5 h-5 text-green-600 dark:text-green-400" />
            </div>
            <h3 className="font-semibold text-gray-900 dark:text-white mb-2">Direct to Google</h3>
            <p className="text-sm text-gray-600 dark:text-gray-400">Your voice data goes directly to Google&apos;s AI. We never intercept or store your conversations.</p>
          </div>
          <div className="bg-white dark:bg-gray-800/50 rounded-2xl p-6 border border-gray-200 dark:border-gray-700 shadow-sm">
            <div className="w-10 h-10 rounded-xl bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center mb-4">
              <Eye className="w-5 h-5 text-purple-600 dark:text-purple-400" />
            </div>
            <h3 className="font-semibold text-gray-900 dark:text-white mb-2">Zero Data by Default</h3>
            <p className="text-sm text-gray-600 dark:text-gray-400">If you don&apos;t save recordings to cloud, we store absolutely no conversation data.</p>
          </div>
          <div className="bg-white dark:bg-gray-800/50 rounded-2xl p-6 border border-gray-200 dark:border-gray-700 shadow-sm">
            <div className="w-10 h-10 rounded-xl bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center mb-4">
              <Lock className="w-5 h-5 text-orange-600 dark:text-orange-400" />
            </div>
            <h3 className="font-semibold text-gray-900 dark:text-white mb-2">Your Choice</h3>
            <p className="text-sm text-gray-600 dark:text-gray-400">Cloud storage is optional. You control whether to save recordings or keep everything local.</p>
          </div>
        </div>

        {/* Content Sections */}
        <div className="space-y-8">
          <section className="bg-white dark:bg-gray-800/50 rounded-2xl p-8 border border-gray-200 dark:border-gray-700 shadow-sm">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-3">
              <span className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center text-blue-600 dark:text-blue-400 text-sm font-bold">1</span>
              How Your Data Flows
            </h2>
            <div className="space-y-4 text-gray-600 dark:text-gray-300">
              <p>When you use Dolphone for AI conversations:</p>
              <div className="bg-gray-50 dark:bg-gray-900/50 rounded-xl p-4 border border-gray-100 dark:border-gray-700">
                <div className="flex items-start gap-3">
                  <Server className="w-5 h-5 text-blue-500 mt-0.5 shrink-0" />
                  <div>
                    <p className="font-medium text-gray-900 dark:text-white">Direct Connection to Google</p>
                    <p className="text-sm mt-1">Whether you use your own API key or purchase credits, your voice data is sent directly to Google&apos;s Gemini API. Dolphone acts only as a bridge - we do not process, store, or analyze your conversation content.</p>
                  </div>
                </div>
              </div>
              <div className="bg-gray-50 dark:bg-gray-900/50 rounded-xl p-4 border border-gray-100 dark:border-gray-700">
                <div className="flex items-start gap-3">
                  <Trash2 className="w-5 h-5 text-green-500 mt-0.5 shrink-0" />
                  <div>
                    <p className="font-medium text-gray-900 dark:text-white">No Data Without Cloud Storage</p>
                    <p className="text-sm mt-1">If you choose not to save recordings to our cloud, we have zero access to your conversation data. Everything stays on your device or goes directly to Google.</p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section className="bg-white dark:bg-gray-800/50 rounded-2xl p-8 border border-gray-200 dark:border-gray-700 shadow-sm">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-3">
              <span className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center text-blue-600 dark:text-blue-400 text-sm font-bold">2</span>
              Cloud Storage (Optional)
            </h2>
            <div className="space-y-4 text-gray-600 dark:text-gray-300">
              <p>If you choose to save recordings to our cloud (Pro feature):</p>
              <ul className="space-y-3">
                <li className="flex items-start gap-3">
                  <div className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-2 shrink-0"></div>
                  <span>Recordings are encrypted at rest and in transit</span>
                </li>
                <li className="flex items-start gap-3">
                  <div className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-2 shrink-0"></div>
                  <span>Only you can access your recordings</span>
                </li>
                <li className="flex items-start gap-3">
                  <div className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-2 shrink-0"></div>
                  <span>You can delete your data at any time</span>
                </li>
                <li className="flex items-start gap-3">
                  <div className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-2 shrink-0"></div>
                  <span>We never share, sell, or use your recordings for training</span>
                </li>
              </ul>
            </div>
          </section>

          <section className="bg-white dark:bg-gray-800/50 rounded-2xl p-8 border border-gray-200 dark:border-gray-700 shadow-sm">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-3">
              <span className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center text-blue-600 dark:text-blue-400 text-sm font-bold">3</span>
              Account Information
            </h2>
            <div className="space-y-4 text-gray-600 dark:text-gray-300">
              <p>When you create an account, we collect:</p>
              <ul className="space-y-3">
                <li className="flex items-start gap-3">
                  <div className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-2 shrink-0"></div>
                  <span><strong>Email address</strong> - For account authentication and important notifications</span>
                </li>
                <li className="flex items-start gap-3">
                  <div className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-2 shrink-0"></div>
                  <span><strong>Display name</strong> - Optional, for personalization</span>
                </li>
                <li className="flex items-start gap-3">
                  <div className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-2 shrink-0"></div>
                  <span><strong>Usage statistics</strong> - Credit balance, subscription status (not conversation content)</span>
                </li>
              </ul>
            </div>
          </section>

          <section className="bg-white dark:bg-gray-800/50 rounded-2xl p-8 border border-gray-200 dark:border-gray-700 shadow-sm">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-3">
              <span className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center text-blue-600 dark:text-blue-400 text-sm font-bold">4</span>
              Third-Party Services
            </h2>
            <div className="space-y-4 text-gray-600 dark:text-gray-300">
              <div className="grid gap-4">
                <div className="bg-gray-50 dark:bg-gray-900/50 rounded-xl p-4 border border-gray-100 dark:border-gray-700">
                  <p className="font-medium text-gray-900 dark:text-white">Google Gemini API</p>
                  <p className="text-sm mt-1">Processes your voice conversations. Subject to <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">Google&apos;s Privacy Policy</a>.</p>
                </div>
                <div className="bg-gray-50 dark:bg-gray-900/50 rounded-xl p-4 border border-gray-100 dark:border-gray-700">
                  <p className="font-medium text-gray-900 dark:text-white">Firebase Authentication</p>
                  <p className="text-sm mt-1">Handles secure sign-in. Subject to <a href="https://firebase.google.com/support/privacy" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">Firebase Privacy Policy</a>.</p>
                </div>
                <div className="bg-gray-50 dark:bg-gray-900/50 rounded-xl p-4 border border-gray-100 dark:border-gray-700">
                  <p className="font-medium text-gray-900 dark:text-white">Apple App Store / Google Play</p>
                  <p className="text-sm mt-1">Processes payments. We never see your payment card details.</p>
                </div>
              </div>
            </div>
          </section>

          <section className="bg-white dark:bg-gray-800/50 rounded-2xl p-8 border border-gray-200 dark:border-gray-700 shadow-sm">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-3">
              <span className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center text-blue-600 dark:text-blue-400 text-sm font-bold">5</span>
              Your Rights
            </h2>
            <div className="space-y-4 text-gray-600 dark:text-gray-300">
              <p>You have the right to:</p>
              <div className="grid sm:grid-cols-2 gap-3">
                <div className="flex items-center gap-2 bg-gray-50 dark:bg-gray-900/50 rounded-lg px-4 py-3">
                  <span className="text-green-500">✓</span> Access your data
                </div>
                <div className="flex items-center gap-2 bg-gray-50 dark:bg-gray-900/50 rounded-lg px-4 py-3">
                  <span className="text-green-500">✓</span> Download your recordings
                </div>
                <div className="flex items-center gap-2 bg-gray-50 dark:bg-gray-900/50 rounded-lg px-4 py-3">
                  <span className="text-green-500">✓</span> Delete your account
                </div>
                <div className="flex items-center gap-2 bg-gray-50 dark:bg-gray-900/50 rounded-lg px-4 py-3">
                  <span className="text-green-500">✓</span> Opt out of analytics
                </div>
              </div>
            </div>
          </section>

          {/* Contact */}
          <section className="bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-900/20 dark:to-purple-900/20 rounded-2xl p-8 border border-blue-100 dark:border-blue-800/50">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-xl bg-white dark:bg-gray-800 flex items-center justify-center shadow-sm">
                <Mail className="w-6 h-6 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">Questions?</h2>
                <p className="text-gray-600 dark:text-gray-300 mb-3">If you have any questions about this Privacy Policy, please contact us:</p>
                <a href="mailto:claude@yihaihechuang.com" className="inline-flex items-center gap-2 text-blue-600 dark:text-blue-400 font-medium hover:underline">
                  claude@yihaihechuang.com
                </a>
              </div>
            </div>
          </section>
        </div>

        {/* Footer Note */}
        <p className="text-center text-sm text-gray-500 dark:text-gray-400 mt-12">
          By using Dolphone, you agree to this Privacy Policy.
        </p>
      </div>
    </div>
  );
}
