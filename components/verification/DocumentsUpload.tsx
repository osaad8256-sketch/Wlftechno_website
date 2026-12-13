// components/verification/DocumentsUpload.tsx
"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Upload, X, CheckCircle, Loader2, CreditCard, IdCard, Building2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { supabase } from "@/app/[locale]/supabase-client";

interface DocumentData {
  document_type: string;
  document_number: string;
  front_image: File | null;
  back_image: File | null;
  expiry_date: string;
  front_image_url?: string | null;
  back_image_url?: string | null;
  issuing_authority?: string;
}
interface DocumentsUploadProps {
  onSave: (data: DocumentData) => void;
  initialData?: Partial<DocumentData>;
  verificationId?: string;
}

const documentTypes = [
  { id: "national_id", label: "documents.nationalId", icon: IdCard },
  { id: "passport", label: "documents.passport", icon: CreditCard },
  { id: "drivers_license", label: "documents.driversLicense", icon: CreditCard },
  { id: "trade_license", label: "documents.tradeLicense", icon: Building2 },
];

export function DocumentsUpload({ onSave, initialData, verificationId }: DocumentsUploadProps) {
  const t = useTranslations("verification");
  const [loading, setLoading] = useState(false);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [formData, setFormData] = useState<DocumentData>({
    document_type: initialData?.document_type || "national_id",
    document_number: initialData?.document_number || "",
    front_image: null,
    back_image: null,
    expiry_date: initialData?.expiry_date || "",
    front_image_url: initialData?.front_image_url,
    back_image_url: initialData?.back_image_url,
    issuing_authority: initialData?.issuing_authority || "",
  });

  const [frontPreview, setFrontPreview] = useState<string | null>(initialData?.front_image_url || null);
  const [backPreview, setBackPreview] = useState<string | null>(initialData?.back_image_url || null);

  const uploadImageToStorage = async (file: File, side: string): Promise<string | null> => {
    if (!verificationId) {
      toast.error("Verification ID not found. Please complete face verification first.");
      return null;
    }

    const fileExt = file.name.split(".").pop();
    const fileName = `${verificationId}/${side}_${Date.now()}.${fileExt}`;
    const filePath = fileName;

    const { error: uploadError } = await supabase.storage
      .from("installmentData")
      .upload(filePath, file);

    if (uploadError) {
      console.error("Upload error:", uploadError);
      toast.error(`Failed to upload ${side} image`);
      return null;
    }

    const { data: { publicUrl } } = supabase.storage
      .from("installmentData")
      .getPublicUrl(filePath);

    return publicUrl;
  };

  const handleFileSelect = (side: 'front' | 'back', file: File) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (side === 'front') {
        setFrontPreview(reader.result as string);
        setFormData(prev => ({ ...prev, front_image: file, front_image_url: undefined }));
      } else {
        setBackPreview(reader.result as string);
        setFormData(prev => ({ ...prev, back_image: file, back_image_url: undefined }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async () => {
    if (!formData.document_number) {
      toast.error(t("documents.documentNumberRequired"));
      return;
    }
    if (!formData.expiry_date) {
      toast.error(t("documents.expiryDateRequired"));
      return;
    }
    if (!formData.document_type) {
      toast.error(t("documents.documentTypeRequired"));
      return;
    }
    if (!frontPreview && !formData.front_image_url) {
      toast.error(t("documents.frontImageRequired"));
      return;
    }
    if (!backPreview && !formData.back_image_url) {
      toast.error(t("documents.backImageRequired"));
      return;
    }

    setLoading(true);
    setUploadingImages(true);

    try {
      let frontImageUrl = formData.front_image_url;
      let backImageUrl = formData.back_image_url;

      if (formData.front_image && !frontImageUrl) {
        frontImageUrl = await uploadImageToStorage(formData.front_image, "front");
        if (!frontImageUrl) {
          toast.error("Failed to upload front image");
          return;
        }
      }

      if (formData.back_image && !backImageUrl) {
        backImageUrl = await uploadImageToStorage(formData.back_image, "back");
        if (!backImageUrl) {
          toast.error("Failed to upload back image");
          return;
        }
      }

      const saveData: any  = {
        document_type: formData.document_type,
        document_number: formData.document_number,
        expiry_date: formData.expiry_date,
        front_image_url: frontImageUrl,
        
        back_image_url: backImageUrl,
        issuing_authority: formData.issuing_authority,
      };

      console.log("📤 Saving documents data:", saveData);
      onSave(saveData);

    } catch (error) {
      console.error("Error in handleSubmit:", error);
      toast.error(t("common.error"));
    } finally {
      setUploadingImages(false);
      setLoading(false);
    }
  };

  const isValid = formData.document_number &&
    (frontPreview || formData.front_image_url) &&
    (backPreview || formData.back_image_url) &&
    formData.expiry_date;

  const selectedType = documentTypes.find(t => t.id === formData.document_type);

  return (
    <div className="space-y-6">
      {/* Document Type Cards */}
      <div>
        <label className="block text-sm font-bold mb-3 text-primary">{t("documents.selectType")}</label>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {documentTypes.map((type) => {
            const Icon = type.icon;
            const isSelected = formData.document_type === type.id;
            return (
              <div
                key={type.id}
                onClick={() => setFormData({ ...formData, document_type: type.id })}
                className={cn(
                  "cursor-pointer rounded-2xl border-2 p-4 text-center transition-all duration-200 hover:scale-105",
                  isSelected
                    ? "border-primary bg-primary/5 shadow-lg"
                    : "border-border/30 bg-background hover:border-primary/30"
                )}
              >
                <div className={cn(
                  "w-12 h-12 rounded-xl mx-auto mb-3 flex items-center justify-center transition-all",
                  isSelected ? "bg-primary/10 shadow-md" : "bg-primary/5"
                )}>
                  <Icon className={cn(
                    "w-6 h-6",
                    isSelected ? "text-primary" : "text-foreground/40"
                  )} />
                </div>
                <p className={cn(
                  "text-xs font-bold",
                  isSelected ? "text-primary" : "text-foreground/60"
                )}>
                  {t(type.label)}
                </p>
                {isSelected && (
                  <CheckCircle className="w-4 h-4 text-green-500 mx-auto mt-2" />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Document Number */}
      <div>
        <label className="block text-sm font-bold mb-2 text-primary">
          {t("documents.documentNumber")} <span className="text-red-500">*</span>
        </label>
        <input
          type="text"
          value={formData.document_number}
          onChange={(e) => setFormData({ ...formData, document_number: e.target.value })}
          className="w-full p-3 rounded-xl border-2 border-primary/20 bg-background focus:border-primary/40 outline-none transition-all"
          placeholder={t("documents.documentNumberPlaceholder")}
        />
      </div>

      {/* Front Side Upload */}
      <div>
        <label className="block text-sm font-bold mb-2 text-primary">
          {t("documents.frontSide")} <span className="text-red-500">*</span>
        </label>
        {!frontPreview ? (
          <div
            onClick={() => document.getElementById('front-upload')?.click()}
            className="border-2 border-dashed border-primary/30 rounded-xl p-8 text-center cursor-pointer hover:border-primary/60 hover:bg-primary/5 transition-all group"
          >
            <Upload className="w-10 h-10 text-primary/40 mx-auto mb-3 group-hover:text-primary/60 transition-all" />
            <p className="text-sm text-primary font-medium">{t("documents.clickToUploadFront")}</p>
            <p className="text-xs text-foreground/40 mt-1">PNG, JPG, JPEG (Max 5MB)</p>
          </div>
        ) : (
          <div className="relative rounded-xl overflow-hidden border-2 border-primary/20 bg-primary/5">
            <img src={frontPreview} alt="Front side" className="w-full object-contain max-h-48" />
            <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/80 to-transparent flex items-center justify-between">
              <button
                onClick={() => {
                  setFrontPreview(null);
                  setFormData(prev => ({ ...prev, front_image: null, front_image_url: undefined }));
                }}
                className="bg-rose-500 hover:bg-rose-600 text-white rounded-full p-2 transition-all"
              >
                <X className="w-4 h-4" />
              </button>
              <span className="text-xs text-white font-medium">
                ✓ Uploaded
              </span>
            </div>
          </div>
        )}
        <input
          id="front-upload"
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFileSelect('front', file);
            e.target.value = '';
          }}
        />
      </div>

      {/* Back Side Upload */}
      <div>
        <label className="block text-sm font-bold mb-2 text-primary">
          {t("documents.backSide")} <span className="text-red-500">*</span>
        </label>
        {!backPreview ? (
          <div
            onClick={() => document.getElementById('back-upload')?.click()}
            className="border-2 border-dashed border-primary/30 rounded-xl p-8 text-center cursor-pointer hover:border-primary/60 hover:bg-primary/5 transition-all group"
          >
            <Upload className="w-10 h-10 text-primary/40 mx-auto mb-3 group-hover:text-primary/60 transition-all" />
            <p className="text-sm text-primary font-medium">{t("documents.clickToUploadBack")}</p>
            <p className="text-xs text-foreground/40 mt-1">PNG, JPG, JPEG (Max 5MB)</p>
          </div>
        ) : (
          <div className="relative rounded-xl overflow-hidden border-2 border-primary/20 bg-primary/5">
            <img src={backPreview} alt="Back side" className="w-full object-contain max-h-48" />
            <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/80 to-transparent flex items-center justify-between">
              <button
                onClick={() => {
                  setBackPreview(null);
                  setFormData(prev => ({ ...prev, back_image: null, back_image_url: undefined }));
                }}
                className="bg-rose-500 hover:bg-rose-600 text-white rounded-full p-2 transition-all"
              >
                <X className="w-4 h-4" />
              </button>
              <span className="text-xs text-white font-medium">
                ✓ Uploaded
              </span>
            </div>
          </div>
        )}
        <input
          id="back-upload"
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFileSelect('back', file);
            e.target.value = '';
          }}
        />
      </div>

      {/* Expiry Date */}
      <div>
        <label className="block text-sm font-bold mb-2 text-primary">
          {t("documents.expiryDate")} <span className="text-red-500">*</span>
        </label>
        <input
          type="date"
          value={formData.expiry_date}
          onChange={(e) => setFormData({ ...formData, expiry_date: e.target.value })}
          className="w-full p-3 rounded-xl border-2 border-primary/20 bg-background focus:border-primary/40 outline-none transition-all"
        />
      </div>


      {/* Submit Button */}
      <Button
        onClick={handleSubmit}
        disabled={!isValid || loading}
        className="w-full py-6 text-lg font-bold rounded-xl bg-primary hover:bg-primary/90"
      >
        {loading ? <Loader2 className="w-5 h-5 mr-2 animate-spin" /> : <CheckCircle className="w-5 h-5 mr-2" />}
        {loading ? t("documents.saving") : t("documents.saveButton")}
      </Button>

      {uploadingImages && (
        <div className="text-center text-primary text-sm">
          Uploading images...
        </div>
      )}
    </div>
  );
}