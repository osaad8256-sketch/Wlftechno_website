import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export default function ContactPage() {
  const t = useTranslations("contact");

  return (
    <div className="min-h-screen pt-32 pb-20 px-4 md:px-8 bg-white">
      <div className="max-w-4xl mx-auto space-y-12">
        <header className="space-y-4">
          <h1 className="text-4xl md:text-5xl font-black text-black">{t("title")}</h1>
          <p className="text-xl text-gray-500 font-medium">{t("subtitle")}</p>
        </header>

        <section className="max-w-2xl">
          <form className="space-y-6">
            <div className="space-y-2">
              <label className="text-sm font-black uppercase tracking-widest text-black">{t("form.name")}</label>
              <Input placeholder={t("form.name")} className="h-12 border-gray-200" />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-black uppercase tracking-widest text-black">{t("form.email")}</label>
              <Input type="email" placeholder={t("form.email")} className="h-12 border-gray-200" />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-black uppercase tracking-widest text-black">{t("form.message")}</label>
              <Textarea placeholder={t("form.message")} className="min-h-[200px] border-gray-200" />
            </div>
            <Button className="h-14 px-8 text-lg font-black rounded-2xl bg-black text-white hover:bg-gray-900 transition-all">
              {t("form.send")}
            </Button>
          </form>
        </section>
      </div>
    </div>
  );
}
