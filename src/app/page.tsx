import Link from "next/link";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { HeroSection } from "@/components/home/HeroSection";
import { CategoriesSection } from "@/components/home/CategoriesSection";
import { AlbumsSection } from "@/components/home/AlbumsSection";
import {
  Globe,
  Brain,
  Clock,
  Shield,
  Sparkles,
  ArrowRight,
  Mic,
} from "lucide-react";

const features = [
  {
    icon: Brain,
    title: "AI-Powered Conversations",
    description:
      "Chat with advanced AI that understands context, remembers your conversation, and responds naturally.",
  },
  {
    icon: Globe,
    title: "Multiple Languages",
    description:
      "Practice speaking in 50+ languages with native-like pronunciation feedback and corrections.",
  },
  {
    icon: Mic,
    title: "Real-time Voice",
    description:
      "Experience seamless voice interactions with ultra-low latency and crystal-clear audio quality.",
  },
  {
    icon: Clock,
    title: "24/7 Availability",
    description:
      "Practice anytime, anywhere. No scheduling needed, no waiting for a partner.",
  },
  {
    icon: Shield,
    title: "Private & Secure",
    description:
      "Your conversations are encrypted and never used to train AI models without consent.",
  },
  {
    icon: Sparkles,
    title: "Personalized Learning",
    description:
      "AI adapts to your skill level and interests to provide the most relevant practice.",
  },
];

const useCases = [
  {
    title: "Language Learning",
    description:
      "Practice speaking with AI tutors who never judge, always have patience, and adapt to your level.",
  },
  {
    title: "Interview Preparation",
    description:
      "Rehearse job interviews with AI that simulates real interviewers and provides detailed feedback.",
  },
  {
    title: "Public Speaking",
    description:
      "Perfect your presentations and speeches with an AI audience that gives constructive criticism.",
  },
];

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      <main className="flex-1">
        {/* Hero Section */}
        <HeroSection />

        {/* Categories Section - AI Personas */}
        <CategoriesSection />

        {/* Public Albums Section */}
        <AlbumsSection />

        {/* Features Section */}
        <section className="py-20 lg:py-32">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-3xl font-bold tracking-tight text-gray-900 dark:text-white sm:text-4xl">
                Everything you need to speak confidently
              </h2>
              <p className="mt-4 text-lg text-gray-600 dark:text-gray-400">
                Dolphone combines cutting-edge AI with thoughtful design to
                create the best voice practice experience.
              </p>
            </div>

            <div className="mt-16 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
              {features.map((feature) => (
                <div
                  key={feature.title}
                  className="group relative rounded-2xl border border-gray-200 bg-white p-6 transition-all hover:border-blue-500 hover:shadow-lg dark:border-gray-800 dark:bg-gray-900 dark:hover:border-blue-500"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-100 text-blue-600 dark:bg-blue-900 dark:text-blue-400">
                    <feature.icon className="h-6 w-6" />
                  </div>
                  <h3 className="mt-4 text-lg font-semibold text-gray-900 dark:text-white">
                    {feature.title}
                  </h3>
                  <p className="mt-2 text-gray-600 dark:text-gray-400">
                    {feature.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Use Cases Section */}
        <section className="bg-gray-50 py-20 dark:bg-gray-900 lg:py-32">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-3xl font-bold tracking-tight text-gray-900 dark:text-white sm:text-4xl">
                Built for every conversation
              </h2>
              <p className="mt-4 text-lg text-gray-600 dark:text-gray-400">
                Whether you&apos;re learning a language or preparing for an
                important moment, Dolphone adapts to your needs.
              </p>
            </div>

            <div className="mt-16 grid gap-8 lg:grid-cols-3">
              {useCases.map((useCase) => (
                <div
                  key={useCase.title}
                  className="overflow-hidden rounded-2xl bg-white shadow-lg dark:bg-gray-800"
                >
                  <div className="h-48 bg-gradient-to-br from-blue-500 to-purple-600" />
                  <div className="p-6">
                    <h3 className="text-xl font-semibold text-gray-900 dark:text-white">
                      {useCase.title}
                    </h3>
                    <p className="mt-2 text-gray-600 dark:text-gray-400">
                      {useCase.description}
                    </p>
                    <Link
                      href="/features"
                      className="mt-4 inline-flex items-center text-sm font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400"
                    >
                      Learn more
                      <ArrowRight className="ml-1 h-4 w-4" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

      </main>

      <Footer />
    </div>
  );
}
