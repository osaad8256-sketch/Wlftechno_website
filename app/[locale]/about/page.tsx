import { useTranslations } from "next-intl";

export default function AboutPage() {
  const t = useTranslations("about");

  return (
    <div className="min-h-screen pt-32 pb-20 px-4 md:px-8 bg-white">
      <div className="max-w-4xl mx-auto space-y-12">
        <header className="space-y-4">
          <h1 className="text-4xl md:text-5xl font-black text-black">{t("title")}</h1>
        </header>

        <section className="prose prose-lg max-w-none text-gray-600 leading-relaxed">
          <p className="text-xl text-black font-medium">{t("content")}</p>
        </section>
      </div>
    </div>
  );
}
