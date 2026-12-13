import { useTranslations } from "next-intl";

export default function PrivacyPage() {
  const t = useTranslations("privacy");

  return (
    <div className="min-h-screen pt-32 pb-20 px-4 md:px-8 bg-white">
      <div className="max-w-4xl mx-auto space-y-12">
        <header className="space-y-4">
          <h1 className="text-4xl md:text-5xl font-black text-black">{t("title")}</h1>
          <p className="text-sm text-gray-500 font-bold uppercase tracking-widest">{t("lastUpdated")}</p>
        </header>

        <section className="prose prose-lg max-w-none text-gray-600 leading-relaxed space-y-8">
          <p className="text-xl text-black font-medium">{t("intro")}</p>
             
          <div className="space-y-4">
            <h2 className="text-2xl font-black text-black">{t("section1.title")}</h2>
            <p>{t("section1.content")}</p>
          </div>

          <div className="space-y-4">
            <h2 className="text-2xl font-black text-black">{t("section2.title")}</h2>
            <p>{t("section2.content")}</p>
          </div>
        </section>
      </div>
    </div>
  );
}
