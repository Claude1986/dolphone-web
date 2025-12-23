import type { Metadata } from "next";
import Link from "next/link";
import { FileText, CreditCard, AlertCircle, Ban, Scale, Mail } from "lucide-react";

export const metadata: Metadata = {
  title: "Terms of Use - Dolphone",
  description: "Dolphone Terms of Use and Service Agreement",
};

export default function TermsPage() {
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
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-purple-100 dark:bg-purple-900/30 mb-6">
            <FileText className="w-8 h-8 text-purple-600 dark:text-purple-400" />
          </div>
          <h1 className="text-4xl font-bold text-gray-900 dark:text-white mb-4">Terms of Use</h1>
          <p className="text-gray-500 dark:text-gray-400">Last updated: December 22, 2024</p>
        </div>

        {/* Quick Summary */}
        <div className="bg-gradient-to-r from-purple-50 to-blue-50 dark:from-purple-900/20 dark:to-blue-900/20 rounded-2xl p-6 mb-12 border border-purple-100 dark:border-purple-800/50">
          <h2 className="font-semibold text-gray-900 dark:text-white mb-3">In Short</h2>
          <p className="text-gray-600 dark:text-gray-300 text-sm leading-relaxed">
            Dolphone is an AI voice conversation app. Use it responsibly. Subscriptions auto-renew unless canceled 24 hours before renewal. AI responses are for reference only, not professional advice. By using Dolphone, you agree to these terms.
          </p>
        </div>

        {/* Content Sections */}
        <div className="space-y-8">
          <section className="bg-white dark:bg-gray-800/50 rounded-2xl p-8 border border-gray-200 dark:border-gray-700 shadow-sm">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-3">
              <span className="w-8 h-8 rounded-lg bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center text-purple-600 dark:text-purple-400 text-sm font-bold">1</span>
              Service Description
            </h2>
            <div className="space-y-4 text-gray-600 dark:text-gray-300">
              <p>Dolphone provides:</p>
              <div className="grid sm:grid-cols-2 gap-3">
                <div className="flex items-center gap-3 bg-gray-50 dark:bg-gray-900/50 rounded-lg px-4 py-3">
                  <span className="text-purple-500">•</span> AI voice conversations
                </div>
                <div className="flex items-center gap-3 bg-gray-50 dark:bg-gray-900/50 rounded-lg px-4 py-3">
                  <span className="text-purple-500">•</span> Voice recording & transcription
                </div>
                <div className="flex items-center gap-3 bg-gray-50 dark:bg-gray-900/50 rounded-lg px-4 py-3">
                  <span className="text-purple-500">•</span> Customizable AI personas
                </div>
                <div className="flex items-center gap-3 bg-gray-50 dark:bg-gray-900/50 rounded-lg px-4 py-3">
                  <span className="text-purple-500">•</span> Cloud storage (Pro)
                </div>
              </div>
            </div>
          </section>

          <section className="bg-white dark:bg-gray-800/50 rounded-2xl p-8 border border-gray-200 dark:border-gray-700 shadow-sm">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
                <CreditCard className="w-4 h-4 text-purple-600 dark:text-purple-400" />
              </div>
              Subscriptions & Payments
            </h2>
            <div className="space-y-4 text-gray-600 dark:text-gray-300">
              <div className="bg-amber-50 dark:bg-amber-900/20 rounded-xl p-4 border border-amber-200 dark:border-amber-800/50">
                <div className="flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
                  <div>
                    <p className="font-medium text-amber-800 dark:text-amber-200">Auto-Renewal Notice</p>
                    <p className="text-sm text-amber-700 dark:text-amber-300 mt-1">Subscriptions automatically renew unless canceled at least 24 hours before the end of the current billing period.</p>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-start gap-3">
                  <div className="w-1.5 h-1.5 rounded-full bg-purple-500 mt-2 shrink-0"></div>
                  <span><strong>Dolphone Pro</strong> - Monthly or annual subscription with enhanced features</span>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-1.5 h-1.5 rounded-full bg-purple-500 mt-2 shrink-0"></div>
                  <span><strong>Credits</strong> - One-time purchase for AI usage, non-refundable, no expiration</span>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-1.5 h-1.5 rounded-full bg-purple-500 mt-2 shrink-0"></div>
                  <span><strong>Manage Subscription</strong> - Cancel or modify through App Store or Google Play settings</span>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-1.5 h-1.5 rounded-full bg-purple-500 mt-2 shrink-0"></div>
                  <span><strong>Refunds</strong> - Contact Apple or Google directly per their refund policies</span>
                </div>
              </div>
            </div>
          </section>

          <section className="bg-white dark:bg-gray-800/50 rounded-2xl p-8 border border-gray-200 dark:border-gray-700 shadow-sm">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
                <Ban className="w-4 h-4 text-purple-600 dark:text-purple-400" />
              </div>
              Acceptable Use
            </h2>
            <div className="space-y-4 text-gray-600 dark:text-gray-300">
              <p>You agree NOT to:</p>
              <div className="grid gap-2">
                <div className="flex items-center gap-3 bg-red-50 dark:bg-red-900/20 rounded-lg px-4 py-3 border border-red-100 dark:border-red-800/50">
                  <span className="text-red-500">✗</span>
                  <span className="text-gray-700 dark:text-gray-300">Use the service for illegal activities</span>
                </div>
                <div className="flex items-center gap-3 bg-red-50 dark:bg-red-900/20 rounded-lg px-4 py-3 border border-red-100 dark:border-red-800/50">
                  <span className="text-red-500">✗</span>
                  <span className="text-gray-700 dark:text-gray-300">Generate harmful, hateful, or discriminatory content</span>
                </div>
                <div className="flex items-center gap-3 bg-red-50 dark:bg-red-900/20 rounded-lg px-4 py-3 border border-red-100 dark:border-red-800/50">
                  <span className="text-red-500">✗</span>
                  <span className="text-gray-700 dark:text-gray-300">Attempt to reverse engineer or exploit the system</span>
                </div>
                <div className="flex items-center gap-3 bg-red-50 dark:bg-red-900/20 rounded-lg px-4 py-3 border border-red-100 dark:border-red-800/50">
                  <span className="text-red-500">✗</span>
                  <span className="text-gray-700 dark:text-gray-300">Use automated systems without permission</span>
                </div>
              </div>
            </div>
          </section>

          <section className="bg-white dark:bg-gray-800/50 rounded-2xl p-8 border border-gray-200 dark:border-gray-700 shadow-sm">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
                <AlertCircle className="w-4 h-4 text-purple-600 dark:text-purple-400" />
              </div>
              AI Content Disclaimer
            </h2>
            <div className="space-y-4 text-gray-600 dark:text-gray-300">
              <div className="bg-blue-50 dark:bg-blue-900/20 rounded-xl p-4 border border-blue-200 dark:border-blue-800/50">
                <p className="text-blue-800 dark:text-blue-200">
                  <strong>Important:</strong> AI-generated content is for informational and entertainment purposes only. Do not rely on it for professional advice (medical, legal, financial, etc.).
                </p>
              </div>
              <ul className="space-y-2">
                <li className="flex items-start gap-3">
                  <div className="w-1.5 h-1.5 rounded-full bg-purple-500 mt-2 shrink-0"></div>
                  <span>AI responses may not be accurate or complete</span>
                </li>
                <li className="flex items-start gap-3">
                  <div className="w-1.5 h-1.5 rounded-full bg-purple-500 mt-2 shrink-0"></div>
                  <span>Always verify important information with qualified professionals</span>
                </li>
                <li className="flex items-start gap-3">
                  <div className="w-1.5 h-1.5 rounded-full bg-purple-500 mt-2 shrink-0"></div>
                  <span>Dolphone is not responsible for decisions made based on AI responses</span>
                </li>
              </ul>
            </div>
          </section>

          <section className="bg-white dark:bg-gray-800/50 rounded-2xl p-8 border border-gray-200 dark:border-gray-700 shadow-sm">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
                <Scale className="w-4 h-4 text-purple-600 dark:text-purple-400" />
              </div>
              Liability & Warranties
            </h2>
            <div className="space-y-4 text-gray-600 dark:text-gray-300">
              <div className="bg-gray-50 dark:bg-gray-900/50 rounded-xl p-4 border border-gray-100 dark:border-gray-700">
                <p className="text-sm">
                  The service is provided &quot;AS IS&quot; without warranties. We are not liable for indirect, incidental, or consequential damages. We may terminate accounts for violations at our discretion.
                </p>
              </div>
            </div>
          </section>

          {/* Apple Terms */}
          <section className="bg-white dark:bg-gray-800/50 rounded-2xl p-8 border border-gray-200 dark:border-gray-700 shadow-sm">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4">Apple App Store Users</h2>
            <p className="text-gray-600 dark:text-gray-300">
              If you download from the Apple App Store, you also agree to Apple&apos;s{" "}
              <a
                href="https://www.apple.com/legal/internet-services/itunes/dev/stdeula/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-purple-600 dark:text-purple-400 hover:underline font-medium"
              >
                Licensed Application End User License Agreement
              </a>.
            </p>
          </section>

          {/* Contact */}
          <section className="bg-gradient-to-r from-purple-50 to-blue-50 dark:from-purple-900/20 dark:to-blue-900/20 rounded-2xl p-8 border border-purple-100 dark:border-purple-800/50">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-xl bg-white dark:bg-gray-800 flex items-center justify-center shadow-sm">
                <Mail className="w-6 h-6 text-purple-600 dark:text-purple-400" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">Questions?</h2>
                <p className="text-gray-600 dark:text-gray-300 mb-3">If you have any questions about these Terms, please contact us:</p>
                <a href="mailto:claude@yihaihechuang.com" className="inline-flex items-center gap-2 text-purple-600 dark:text-purple-400 font-medium hover:underline">
                  claude@yihaihechuang.com
                </a>
              </div>
            </div>
          </section>
        </div>

        {/* Footer Note */}
        <p className="text-center text-sm text-gray-500 dark:text-gray-400 mt-12">
          By using Dolphone, you acknowledge that you have read and agree to these Terms of Use.
        </p>
      </div>
    </div>
  );
}
