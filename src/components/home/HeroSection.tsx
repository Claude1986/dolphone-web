"use client";

import { useTranslation } from "@/contexts/LanguageContext";

export function HeroSection() {
  const { t } = useTranslation();

  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-blue-50 to-white dark:from-gray-900 dark:to-gray-950">
      <div className="absolute inset-0 bg-grid-pattern opacity-5" />
      <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-32">
        <div className="mx-auto max-w-3xl text-center">
          <h1 className="text-4xl font-bold tracking-tight text-gray-900 dark:text-white sm:text-5xl lg:text-6xl">
            {t("home.heroTitle")}{" "}
            <span className="bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
              {t("home.heroTitleHighlight")}
            </span>
          </h1>
          <p className="mt-6 text-lg text-gray-600 dark:text-gray-400 sm:text-xl">
            {t("home.heroSubtitle")}
          </p>
        </div>

        {/* Hero Cards - 3 Use Cases */}
        <div className="mt-16 grid gap-6 md:grid-cols-3">
          {/* Card 1: Voice Memo */}
          <div className="relative">
            <div className="absolute -inset-2 rounded-2xl bg-gradient-to-r from-orange-500 to-yellow-500 opacity-20 blur-xl" />
            <div className="relative rounded-2xl border border-gray-200 bg-white p-5 shadow-xl dark:border-gray-800 dark:bg-gray-900 h-full">
              <div className="flex items-center gap-2 mb-4">
                <span className="text-lg">🎙️</span>
                <h3 className="font-semibold text-gray-900 dark:text-white text-sm">{t("home.useCaseVoiceMemo")}</h3>
              </div>
              <div className="space-y-3">
                <div className="flex items-start gap-2 justify-end">
                  <div className="rounded-lg bg-gray-100 p-2.5 dark:bg-gray-800">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs">🎤</span>
                      <span className="text-xs text-gray-500">语音消息</span>
                    </div>
                    <p className="text-xs text-gray-600 dark:text-gray-400 italic">
                      &ldquo;今天下午要抢汉堡王优惠券，然后去游泳，最后吃晚饭...&rdquo;
                    </p>
                  </div>
                  <div className="w-6 h-6 rounded-full bg-blue-200 dark:bg-blue-800 flex items-center justify-center shrink-0">
                    <span className="text-xs">👤</span>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/dolphone_logo_256.png"
                    alt="AI"
                    width="24"
                    height="24"
                    className="rounded-full shrink-0"
                  />
                  <div className="rounded-lg bg-blue-500 p-2.5 text-white">
                    <p className="text-xs leading-relaxed">
                      📋 <strong>对话总结</strong><br />
                      📝 下午活动<br />
                      • 今天下午抢汉堡王的优惠券<br />
                      • 然后去游泳<br />
                      • 最后吃晚饭
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Card 2: Picture Book Reading */}
          <div className="relative">
            <div className="absolute -inset-2 rounded-2xl bg-gradient-to-r from-green-500 to-teal-500 opacity-20 blur-xl" />
            <div className="relative rounded-2xl border border-gray-200 bg-white p-5 shadow-xl dark:border-gray-800 dark:bg-gray-900 h-full">
              <div className="flex items-center gap-2 mb-4">
                <span className="text-lg">📚</span>
                <h3 className="font-semibold text-gray-900 dark:text-white text-sm">{t("home.useCasePictureBook")}</h3>
              </div>
              <div className="space-y-3">
                <div className="flex items-start gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/dolphone_logo_256.png"
                    alt="AI"
                    width="24"
                    height="24"
                    className="rounded-full shrink-0"
                  />
                  <div className="rounded-lg bg-blue-500 p-2.5 text-white">
                    <p className="text-xs leading-relaxed">
                      宝贝，我们来认识几个新朋友吧！🦋<br /><br />
                      第一个词，跟我读：<br />
                      <span className="text-lg font-bold">fly</span> (飞)
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2 justify-end">
                  <div className="rounded-lg bg-gray-100 p-2.5 dark:bg-gray-800">
                    <p className="text-sm text-gray-700 dark:text-gray-300 font-medium">
                      &ldquo;Fly!&rdquo; 🎉
                    </p>
                  </div>
                  <div className="w-6 h-6 rounded-full bg-pink-200 dark:bg-pink-800 flex items-center justify-center shrink-0">
                    <span className="text-xs">👧</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Card 3: IELTS Speaking Practice */}
          <div className="relative">
            <div className="absolute -inset-2 rounded-2xl bg-gradient-to-r from-blue-500 to-purple-500 opacity-20 blur-xl" />
            <div className="relative rounded-2xl border border-gray-200 bg-white p-5 shadow-xl dark:border-gray-800 dark:bg-gray-900 h-full">
              <div className="flex items-center gap-2 mb-4">
                <span className="text-lg">🎓</span>
                <h3 className="font-semibold text-gray-900 dark:text-white text-sm">{t("home.useCaseIELTS")}</h3>
              </div>
              <div className="space-y-3">
                <div className="flex items-start gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/dolphone_logo_256.png"
                    alt="AI"
                    width="24"
                    height="24"
                    className="rounded-full shrink-0"
                  />
                  <div className="rounded-lg bg-blue-500 p-2.5 text-white">
                    <p className="text-xs leading-relaxed">
                      Hello! Let&apos;s tackle the IELTS Part 3 question:<br /><br />
                      <em>&ldquo;Why do some people choose to work long hours?&rdquo;</em><br /><br />
                      To give a comprehensive answer, we will explore through three dimensions:<br />
                      📊 Financial Incentives<br />
                      📈 Career Progression<br />
                      🏢 Workplace Culture
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
