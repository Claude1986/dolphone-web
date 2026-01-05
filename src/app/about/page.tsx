import type { Metadata } from "next";
import Link from "next/link";
import {
  Heart,
  Target,
  Users,
  Lightbulb,
  Shield,
  Globe,
  Sparkles,
  Zap,
  Mail,
  ExternalLink,
  Keyboard,
  Mic,
} from "lucide-react";

export const metadata: Metadata = {
  title: "About Us - Dolphone",
  description:
    "Learn about Dolphone - Transforming communication through intelligent AI-powered voice technology",
};

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-50 to-white dark:from-gray-900 dark:to-gray-950">
      {/* Header */}
      <div className="bg-white/80 backdrop-blur-sm border-b border-gray-200 dark:bg-gray-950/80 dark:border-gray-800 sticky top-0 z-10">
        <div className="mx-auto max-w-5xl px-4 py-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="inline-flex items-center text-sm text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100 transition-colors"
          >
            <svg
              className="mr-2 h-4 w-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 19l-7-7 7-7"
              />
            </svg>
            Back to Home
          </Link>
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        {/* Hero Section */}
        <div className="text-center mb-16">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-gradient-to-br from-blue-500 to-purple-600 mb-6">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/dolphone_logo_256.png"
              alt="Dolphone Logo"
              width="80"
              height="80"
              className="rounded-2xl"
            />
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold text-gray-900 dark:text-white mb-6">
            About Dolphone
          </h1>
          <p className="text-xl text-gray-600 dark:text-gray-300 max-w-3xl mx-auto leading-relaxed">
            Transforming communication through intelligent AI-powered voice
            technology. We&apos;re breaking down language barriers, enhancing
            productivity, and making every conversation more meaningful.
          </p>
        </div>

        {/* Mission Section */}
        <section className="mb-16">
          <div className="bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-900/20 dark:to-purple-900/20 rounded-3xl p-8 sm:p-12 border border-blue-100 dark:border-blue-800/50">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-12 h-12 rounded-xl bg-white dark:bg-gray-800 flex items-center justify-center shadow-sm">
                <Target className="w-6 h-6 text-blue-600 dark:text-blue-400" />
              </div>
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                Our Mission
              </h2>
            </div>
            <p className="text-lg text-gray-700 dark:text-gray-300 leading-relaxed">
              At Dolphone, we believe that meaningful conversations should be
              accessible to everyone. Our mission is to leverage cutting-edge AI
              technology to create natural, intelligent voice interactions that
              help people learn languages, prepare for important conversations,
              and connect across cultural boundaries.
            </p>
          </div>
        </section>

        {/* Vision Cards */}
        <section className="mb-16">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-8 text-center">
            Our Vision
          </h2>
          <div className="grid md:grid-cols-3 gap-6">
            <div className="bg-white dark:bg-gray-800/50 rounded-2xl p-6 border border-gray-200 dark:border-gray-700 shadow-sm hover:shadow-md transition-shadow">
              <div className="w-12 h-12 rounded-xl bg-green-100 dark:bg-green-900/30 flex items-center justify-center mb-4">
                <Globe className="w-6 h-6 text-green-600 dark:text-green-400" />
              </div>
              <h3 className="font-semibold text-gray-900 dark:text-white mb-2 text-lg">
                Global Accessibility
              </h3>
              <p className="text-gray-600 dark:text-gray-400">
                Making intelligent communication tools available to everyone,
                everywhere. Supporting 100+ languages to connect the world.
              </p>
            </div>
            <div className="bg-white dark:bg-gray-800/50 rounded-2xl p-6 border border-gray-200 dark:border-gray-700 shadow-sm hover:shadow-md transition-shadow">
              <div className="w-12 h-12 rounded-xl bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center mb-4">
                <Lightbulb className="w-6 h-6 text-purple-600 dark:text-purple-400" />
              </div>
              <h3 className="font-semibold text-gray-900 dark:text-white mb-2 text-lg">
                Innovation First
              </h3>
              <p className="text-gray-600 dark:text-gray-400">
                Continuously pushing the boundaries of AI technology to deliver
                the most natural and helpful conversation experiences.
              </p>
            </div>
            <div className="bg-white dark:bg-gray-800/50 rounded-2xl p-6 border border-gray-200 dark:border-gray-700 shadow-sm hover:shadow-md transition-shadow">
              <div className="w-12 h-12 rounded-xl bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center mb-4">
                <Heart className="w-6 h-6 text-orange-600 dark:text-orange-400" />
              </div>
              <h3 className="font-semibold text-gray-900 dark:text-white mb-2 text-lg">
                User-Centered Design
              </h3>
              <p className="text-gray-600 dark:text-gray-400">
                Every feature we build starts with understanding user needs.
                Your privacy, security, and experience are our top priorities.
              </p>
            </div>
          </div>
        </section>

        {/* Core Values */}
        <section className="mb-16">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-8 text-center">
            Core Values
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              {
                icon: Shield,
                title: "Privacy & Security",
                desc: "Your data is yours. We protect it with industry-leading security.",
                color: "blue",
              },
              {
                icon: Sparkles,
                title: "Continuous Innovation",
                desc: "Always improving, always evolving with the latest AI advances.",
                color: "purple",
              },
              {
                icon: Users,
                title: "Inclusive Design",
                desc: "Building products that work for everyone, regardless of background.",
                color: "green",
              },
              {
                icon: Zap,
                title: "User Empowerment",
                desc: "Giving you the tools to communicate more effectively.",
                color: "yellow",
              },
              {
                icon: Heart,
                title: "Open Communication",
                desc: "Transparent about how we work and how we use technology.",
                color: "red",
              },
              {
                icon: Target,
                title: "Excellence in Execution",
                desc: "Committed to delivering the highest quality in everything we do.",
                color: "indigo",
              },
            ].map((value, index) => (
              <div
                key={index}
                className="flex items-start gap-4 bg-white dark:bg-gray-800/50 rounded-xl p-4 border border-gray-200 dark:border-gray-700"
              >
                <div
                  className={`w-10 h-10 rounded-lg bg-${value.color}-100 dark:bg-${value.color}-900/30 flex items-center justify-center shrink-0`}
                >
                  <value.icon
                    className={`w-5 h-5 text-${value.color}-600 dark:text-${value.color}-400`}
                  />
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900 dark:text-white">
                    {value.title}
                  </h3>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    {value.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Our Story */}
        <section className="mb-16">
          <div className="bg-white dark:bg-gray-800/50 rounded-2xl p-8 border border-gray-200 dark:border-gray-700 shadow-sm">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">
              Our Story
            </h2>
            <div className="space-y-4 text-gray-600 dark:text-gray-300 leading-relaxed">
              <p>
                Dolphone was born from a simple observation: despite the
                incredible advances in AI technology, most people still
                struggle with language barriers and miss opportunities for
                meaningful practice conversations.
              </p>
              <p>
                Our team of AI engineers, NLP specialists, UX designers, and
                mobile developers came together with a shared vision: to create
                an AI companion that feels genuinely helpful and natural to talk
                to.
              </p>
              <p>
                Today, Dolphone serves thousands of users across the globe,
                helping them practice languages, prepare for interviews, and
                have meaningful AI conversations in over 100 languages.
              </p>
            </div>
          </div>
        </section>

        {/* Product Family */}
        <section className="mb-16">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-8 text-center">
            Our Product Family
          </h2>
          <div className="grid md:grid-cols-3 gap-6">
            {/* Dolphone */}
            <div className="bg-gradient-to-br from-blue-50 to-cyan-50 dark:from-blue-900/20 dark:to-cyan-900/20 rounded-2xl p-6 border border-blue-200 dark:border-blue-800/50">
              <div className="flex items-center gap-4 mb-4">
                <div className="w-14 h-14 rounded-xl bg-white dark:bg-gray-800 flex items-center justify-center shadow-sm overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/dolphone_logo_256.png"
                    alt="Dolphone"
                    width="56"
                    height="56"
                    className="rounded-xl"
                  />
                </div>
                <div>
                  <h3 className="font-bold text-gray-900 dark:text-white text-lg">
                    Dolphone
                  </h3>
                  <p className="text-sm text-blue-600 dark:text-blue-400">
                    AI Voice Conversations
                  </p>
                </div>
              </div>
              <p className="text-gray-600 dark:text-gray-400 mb-4">
                Natural AI voice conversations for language learning, interview
                prep, and meaningful practice. Talk to AI like talking to a
                friend.
              </p>
              <Link
                href="/"
                className="inline-flex items-center text-blue-600 dark:text-blue-400 font-medium hover:underline"
              >
                Learn more <ExternalLink className="w-4 h-4 ml-1" />
              </Link>
            </div>

            {/* SharkeyBoard */}
            <div className="bg-gradient-to-br from-purple-50 to-pink-50 dark:from-purple-900/20 dark:to-pink-900/20 rounded-2xl p-6 border border-purple-200 dark:border-purple-800/50">
              <div className="flex items-center gap-4 mb-4">
                <div className="w-14 h-14 rounded-xl bg-white dark:bg-gray-800 flex items-center justify-center shadow-sm">
                  <Keyboard className="w-8 h-8 text-purple-600 dark:text-purple-400" />
                </div>
                <div>
                  <h3 className="font-bold text-gray-900 dark:text-white text-lg">
                    SharkeyBoard
                  </h3>
                  <p className="text-sm text-purple-600 dark:text-purple-400">
                    AI-Powered Keyboard
                  </p>
                </div>
              </div>
              <p className="text-gray-600 dark:text-gray-400 mb-4">
                Intelligent AI keyboard that transforms your mobile typing
                experience. Smart suggestions, translations, and AI assistance
                right at your fingertips.
              </p>
              <a
                href="https://sharkeyboard.us"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center text-purple-600 dark:text-purple-400 font-medium hover:underline"
              >
                Visit sharkeyboard.us <ExternalLink className="w-4 h-4 ml-1" />
              </a>
            </div>

            {/* MediMelon */}
            <div className="bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 rounded-2xl p-6 border border-green-200 dark:border-green-800/50">
              <div className="flex items-center gap-4 mb-4">
                <div className="w-14 h-14 rounded-xl bg-white dark:bg-gray-800 flex items-center justify-center shadow-sm">
                  <Heart className="w-8 h-8 text-green-600 dark:text-green-400" />
                </div>
                <div>
                  <h3 className="font-bold text-gray-900 dark:text-white text-lg">
                    MediMelon
                  </h3>
                  <p className="text-sm text-green-600 dark:text-green-400">
                    AI Health Assistant
                  </p>
                </div>
              </div>
              <p className="text-gray-600 dark:text-gray-400 mb-4">
                Your personal AI health companion. Get intelligent food analysis,
                medication insights, and personalized health recommendations.
              </p>
              <a
                href="https://medimelon.com"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center text-green-600 dark:text-green-400 font-medium hover:underline"
              >
                Visit medimelon.com <ExternalLink className="w-4 h-4 ml-1" />
              </a>
            </div>
          </div>
        </section>

        {/* Team Section */}
        <section className="mb-16">
          <div className="bg-white dark:bg-gray-800/50 rounded-2xl p-8 border border-gray-200 dark:border-gray-700 shadow-sm">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-12 h-12 rounded-xl bg-indigo-100 dark:bg-indigo-900/30 flex items-center justify-center">
                <Users className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
              </div>
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                Our Team
              </h2>
            </div>
            <p className="text-gray-600 dark:text-gray-300 leading-relaxed mb-6">
              We&apos;re a passionate team of AI engineers, NLP specialists, UX
              designers, and mobile developers united by a common goal: making
              AI-powered communication accessible and delightful for everyone.
            </p>
            <div className="grid sm:grid-cols-4 gap-4 mb-6">
              {[
                { icon: Zap, label: "AI Engineers" },
                { icon: Globe, label: "NLP Specialists" },
                { icon: Heart, label: "UX Designers" },
                { icon: Mic, label: "Mobile Developers" },
              ].map((role, index) => (
                <div
                  key={index}
                  className="flex flex-col items-center text-center p-4 bg-gray-50 dark:bg-gray-900/50 rounded-xl"
                >
                  <role.icon className="w-8 h-8 text-gray-400 mb-2" />
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    {role.label}
                  </span>
                </div>
              ))}
            </div>
            <Link
              href="/company"
              className="inline-flex items-center gap-2 text-indigo-600 dark:text-indigo-400 font-medium hover:underline"
            >
              Company Profile <ExternalLink className="w-4 h-4" />
            </Link>
          </div>
        </section>

        {/* Contact Section */}
        <section className="bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-900/20 dark:to-purple-900/20 rounded-2xl p-8 border border-blue-100 dark:border-blue-800/50">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-white dark:bg-gray-800 flex items-center justify-center shadow-sm">
              <Mail className="w-6 h-6 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
                Get in Touch
              </h2>
              <p className="text-gray-600 dark:text-gray-300 mb-3">
                Have questions, feedback, or just want to say hello? We&apos;d
                love to hear from you!
              </p>
              <a
                href="mailto:claude@yihaihechuang.com"
                className="inline-flex items-center gap-2 text-blue-600 dark:text-blue-400 font-medium hover:underline"
              >
                claude@yihaihechuang.com
              </a>
            </div>
          </div>
        </section>

        {/* Footer */}
        <div className="text-center mt-12 pt-8 border-t border-gray-200 dark:border-gray-800">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            &copy; {new Date().getFullYear()} Dolphone. All rights reserved.
          </p>
        </div>
      </div>
    </div>
  );
}
