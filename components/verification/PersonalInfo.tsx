"use client";

import { useState, useEffect } from "react";
import { useTranslations, useLocale } from "next-intl";
import { Button } from "@/components/ui/button";
import { CheckCircle, Loader2 } from "lucide-react";
import { supabase } from "@/app/[locale]/supabase-client";
import { PhoneInput } from "react-international-phone";
import { countries , ICountry } from "countries-list";

interface PersonalData {
  full_name: string;
  national_id: string;
  date_of_birth: string;
  phone_number: string;
  email: string;
  residential_address: string;
  city: string;
  postal_code: string;
  country: string;
}

interface PersonalInfoProps {
  onSave: (data: PersonalData) => void;
  initialData?: Partial<PersonalData>;
  verificationId?: string | null;
}
const countriesArray = Object.entries(countries).map(([code, country]) => ({
  code,
  name: (country as any).name,
  emoji: (country as any).emoji,
})).sort((a, b) => a.name.localeCompare(b.name));

export function PersonalInfo({ onSave, initialData, verificationId }: PersonalInfoProps) {
  const t = useTranslations("verification");
  const locale = useLocale();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState<PersonalData>({
    full_name: initialData?.full_name || "",
    national_id: initialData?.national_id || "",
    date_of_birth: initialData?.date_of_birth || "",
    phone_number: initialData?.phone_number || "",
    email: initialData?.email || "",
    residential_address: initialData?.residential_address || "",
    city: initialData?.city || "",
    postal_code: initialData?.postal_code || "",
    country: initialData?.country || "AE",
  });

  useEffect(() => {
    const loadUserEmail = async () => {
      if (!formData.email) {
        const { data: { user } } = await supabase.auth.getUser();
        if (user?.email) {
          setFormData(prev => ({ ...prev, email: user.email || "" }));
        }
      }
    };
    loadUserEmail();
  }, []);

  const handleSubmit = async () => {
    if (!formData.full_name || !formData.email) {
      alert(t("common.error"));
      return;
    }

    setLoading(true);
    onSave(formData);
    setLoading(false);
  };

  const isValid = formData.full_name && formData.email && formData.city && formData.country && formData.date_of_birth && formData.national_id && formData.phone_number.length > 5 && formData.residential_address && formData.postal_code;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="md:col-span-2">
          <label className="block text-sm font-bold mb-2 text-primary">{t("fullName")}</label>
          <input
            type="text"
            value={formData.full_name}
            onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
            className="w-full p-3 rounded-xl border-2 border-primary/20 bg-background focus:border-primary/40 outline-none transition-all"
            placeholder={t("fullNamePlaceholder")}
          />
        </div>

        <div>
          <label className="block text-sm font-bold mb-2 text-primary">{t("nationalIdNumber")}</label>
          <input
            type="text"
            value={formData.national_id}
            onChange={(e) => setFormData({ ...formData, national_id: e.target.value })}
            className="w-full p-3 rounded-xl border-2 border-primary/20 bg-background focus:border-primary/40 outline-none transition-all"
            placeholder={t("fullNamePlaceholder")}
          />
        </div>

        <div>
          <label className="block text-sm font-bold mb-2 text-primary">{t("dateOfBirth")}</label>
          <input
            type="date"
            value={formData.date_of_birth}
            onChange={(e) => setFormData({ ...formData, date_of_birth: e.target.value })}
            className="w-full p-3 rounded-xl border-2 border-primary/20 bg-background focus:border-primary/40 outline-none transition-all"
          />
        </div>

        <div>
          <label className="block text-sm font-bold mb-2 text-primary">{t("phoneNumber")}</label>
          <PhoneInput
            defaultCountry="eg"
            value={formData.phone_number}
            onChange={(phone) => setFormData({ ...formData, phone_number: phone })}
            className="w-full p-3 rounded-xl focus:border-primary/40 outline-none transition-all"
            inputClassName="w-full p-8 rounded-xl border-2 border-primary/20 bg-background focus:border-primary/40 outline-none transition-all"
          />
        </div>

        <div>
          <label className="block text-sm font-bold mb-2 text-primary">{t("emailAddress")}</label>
          <input
            type="email"
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            className="w-full p-3 rounded-xl border-2 border-primary/20 bg-background focus:border-primary/40 outline-none transition-all"
            placeholder={t("emailPlaceholder")}
          />
        </div>

        <div className="md:col-span-2">
          <label className="block text-sm font-bold mb-2 text-primary">{t("residentialAddress")}</label>
          <input
            type="text"
            value={formData.residential_address}
            onChange={(e) => setFormData({ ...formData, residential_address: e.target.value })}
            className="w-full p-3 rounded-xl border-2 border-primary/20 bg-background focus:border-primary/40 outline-none transition-all"
            placeholder={t("addressPlaceholder")}
          />
        </div>

        <div>
          <label className="block text-sm font-bold mb-2 text-primary">{t("city")}</label>
          <input
            type="text"
            value={formData.city}
            onChange={(e) => setFormData({ ...formData, city: e.target.value })}
            className="w-full p-3 rounded-xl border-2 border-primary/20 bg-background focus:border-primary/40 outline-none transition-all"
            placeholder={t("city")}
          />
        </div>

        <div>
          <label className="block text-sm font-bold mb-2 text-primary">{t("postalCode")}</label>
          <input
            type="text"
            value={formData.postal_code}
            onChange={(e) => setFormData({ ...formData, postal_code: e.target.value })}
            className="w-full p-3 rounded-xl border-2 border-primary/20 bg-background focus:border-primary/40 outline-none transition-all"
            placeholder={t("postalCode")}
          />
        </div>

        <div className="md:col-span-2">
          <label className="block text-sm font-bold mb-2 text-primary">{t("country")}</label>
          <select
            value={formData.country}
            onChange={(e) => setFormData({ ...formData, country: e.target.value })}
            className="w-full p-3 rounded-xl border-2 border-primary/20 bg-background focus:border-primary/40 outline-none transition-all"
          >
            {countriesArray.map((country) => (
              <option key={country.code} value={country.code}>
                {country.emoji} {country.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <Button onClick={handleSubmit} disabled={!isValid || loading} className="w-full py-6 text-lg font-bold mt-4">
        {loading ? <Loader2 className="w-5 h-5 mr-2 animate-spin" /> : <CheckCircle className="w-5 h-5 mr-2" />}
        {loading ? t("saving") : t("saveButton")}
      </Button>
    </div>
  );
}