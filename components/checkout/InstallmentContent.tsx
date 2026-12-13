"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useTranslations, useLocale } from "next-intl";
import { Button } from "@/components/ui/button";
import { CheckCircle, User, FileText, Camera, Shield, ArrowLeft, ArrowRight, CreditCard, Loader2, CircleAlert, MapPin, Truck, Wallet, Plus, X, Check, Phone, Building2, Landmark, Save, Sparkles, ShoppingBag, Calendar } from "lucide-react";
import { FaceVerification } from "@/components/verification/FaceVerification";
import { DocumentsUpload } from "@/components/verification/DocumentsUpload";
import { PersonalInfo } from "@/components/verification/PersonalInfo";
import Image from "next/image";
import { Product, ProductColor, Variant } from "@/app/[locale]/types";
import { supabase } from "@/app/[locale]/supabase-client";
import { toast } from "sonner";
import { PhoneInput } from 'react-international-phone';
import 'react-international-phone/style.css';
import { Input } from "@/components/ui/input";
import { countries } from "countries-list";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { formatAed } from "@/lib/pricing";
import { Translate } from "../Translate";
import { Skeleton } from "../ui/skeleton";

type Step = {
  number: number;
  title: string;
  icon: React.ElementType;
  description: string;
};

type ShippingMethod = {
  id: string;
  name: string;
  price: number;
  description: string;
  estimated_days_max: number;
  estimated_days_min: number;
  estimated_days: number | null;
  is_active: boolean;

};

type UserAddress = {
  id: string;
  user_id: string;
  label?: string | null;
  address_line_1?: string | null;
  address_line_2?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  phone?: string | undefined;
  another_phone?: string | null;
  area?: string | null;
  street?: string | null;
  building?: string | null;
  notes?: string | null;
};

type AddressFormState = Omit<UserAddress, "id" | "user_id">;

interface DeliveryInfoData {
  recipient_name: string;
  delivery_address: string;
  id: string;
  city: string;
  postal_code: string;
  country: string;
  delivery_instructions: string;
}

interface InstallmentContentProps {
  productData?: Product | null;
  color: ProductColor | null;
  varient: Variant | null;
  installmentData?: {
    installment_plans: {
      id: string;
      name: string;
      months: number;
      Deposit: number;
      interest_rate: number;
    };
  } | null;
  customPlans?: any[];
  quantity: number;
}

export default function MerchantVerificationPage({ productData, installmentData, customPlans, color, varient, quantity }: InstallmentContentProps) {
  const router = useRouter();
  const t = useTranslations("verification");
  const locale = useLocale();
  console.log(color, varient, quantity);
  // Step states
  const [currentStep, setCurrentStep] = useState(1);
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);
  const [verificationId, setVerificationId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [processingPayment, setProcessingPayment] = useState(false);

  // Pending save states (for when verificationId isn't ready yet)
  const [pendingSaveData, setPendingSaveData] = useState<any>(null);
  const [pendingSaveType, setPendingSaveType] = useState<string | null>(null);

  // Loading states
  const [savingFace, setSavingFace] = useState(false);
  const [savingDocuments, setSavingDocuments] = useState(false);
  const [savingPersonal, setSavingPersonal] = useState(false);
  const [savingAddress, setSavingAddress] = useState(false);
  const [savingDelivery, setSavingDelivery] = useState(false);

  // Verification data
  const [faceImage, setFaceImage] = useState<string | null>(null);
  const [faceData, setFaceData] = useState<any>(null);
  const [documentsData, setDocumentsData] = useState<any>(null);
  const [personalData, setPersonalData] = useState<any>(null);
  const [selectedCountry, setSelectedCountry] = useState<string>("");

  // Shipping and Address states
  const [shippingMethods, setShippingMethods] = useState<ShippingMethod[]>([]);
  const [addresses, setAddresses] = useState<UserAddress[]>([]);
  const [selectedShippingMethodId, setSelectedShippingMethodId] = useState<string>("");
  const [selectedAddressId, setSelectedAddressId] = useState<string>("");
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [editingAddress, setEditingAddress] = useState<UserAddress | null>(null);
  const [loadingShippingmehtods, setLoadingShippingMethods] = useState(true);
  const [addressForm, setAddressForm] = useState<AddressFormState>({
    label: "",
    address_line_1: "",
    address_line_2: "",
    city: "",
    state: "",
    country: "",
    phone: "",
    another_phone: "",
    area: "",
    street: "",
    building: "",
    notes: "",
  });

  // Delivery data state
  const [deliveryData, setDeliveryData] = useState<DeliveryInfoData>({
    recipient_name: "",
    delivery_address: "",
    id: "",
    city: "",
    postal_code: "",
    country: "AE",
    delivery_instructions: "",
  });

  const steps: Step[] = [
    { number: 1, title: t("steps.facePhoto"), icon: Camera, description: t("descriptions.uploadPhoto") },
    { number: 2, title: t("steps.documents"), icon: FileText, description: t("descriptions.uploadDocuments") },
    { number: 3, title: t("steps.personalInfo"), icon: User, description: t("descriptions.yourDetails") },
    { number: 4, title: t("steps.deliveryInfo"), icon: MapPin, description: t("descriptions.enterDelivery") },
    { number: 5, title: t("steps.review"), icon: Shield, description: t("descriptions.submitEverything") },
  ];

  // Helper to add completed step
  const addCompletedStep = (step: number) => {
    setCompletedSteps(prev => prev.includes(step) ? prev : [...prev, step]);
  };
  const countriesArray = Object.entries(countries)
    .map(([code, c]) => ({ code, name: c.name }))
    .sort((a, b) => a.name.localeCompare(b.name));
  // ============ SAVE FUNCTIONS ============

  // Create a new verification (called once at the beginning)
  const createVerification = useCallback(async (): Promise<string | null> => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast.error("Please log in");
        return null;
      }

      const planId = installmentData?.installment_plans?.id || customPlans?.[0]?.id || null;

      const { data: newVerif, error: createError } = await supabase
        .from("merchant_verifications")
        .insert({
          user_id: user.id,
          product_id: productData?.id,
          installment_plan_id: planId,

          status: "draft",
          current_step: 1,
          created_at: new Date().toISOString(),
        })
        .select()
        .single();

      if (createError || !newVerif) {
        console.error("Error creating verification:", createError);
        toast.error("Failed to start verification process");
        return null;
      }

      return newVerif.id;
    } catch (error) {
      console.error("Error in createVerification:", error);
      return null;
    }
  }, [productData?.id, installmentData?.installment_plans?.id, customPlans]);

  // Ensure verification exists (creates if not exists)
  const ensureVerification = useCallback(async (): Promise<string | null> => {
    if (verificationId) return verificationId;

    const newId = await createVerification();
    if (newId) {
      setVerificationId(newId);
      return newId;
    }
    return null;
  }, [verificationId, createVerification]);

  // Save face data
  const saveFaceData = async (videoUrl: string, verificationData: any) => {
    const id = await ensureVerification();
    if (!id) return false;

    try {
      const { error } = await supabase
        .from("merchant_verifications")
        .update({
          current_step: 2,
          face_image: videoUrl, // Using face_image column for the video URL for now, or we could add face_video
          updated_at: new Date().toISOString()
        })
        .eq("id", id);

      if (error) throw error;

      return true;
    } catch (error) {
      console.error("Error saving face data:", error);
      return false;
    }
  };

  // Save documents data
  const saveDocumentsData = async (data: any) => {
    const id = await ensureVerification();
    if (!id) {
      setPendingSaveData(data);
      setPendingSaveType("documents");
      return false;
    }

    try {
      const saveData = {
        verification_id: id,
        document_type: data.document_type,
        document_number: data.document_number,
        expiry_date: data.expiry_date,
        front_image_url: data.front_image || data.front_image_url,
        back_image_url: data.back_image || data.back_image_url,
        issuing_authority: data.issuing_authority,
        status: 'pending',
      };

      const { error } = await supabase
        .from("verification_documents")
        .upsert(saveData, { onConflict: 'verification_id' });

      if (error) throw error;

      await supabase
        .from("merchant_verifications")
        .update({ current_step: 3, updated_at: new Date().toISOString() })
        .eq("id", id);

      setDocumentsData(data);
      addCompletedStep(2);
      setCurrentStep(3);
      toast.success("Documents saved successfully");
      return true;
    } catch (error) {
      console.error("Error saving documents:", error);
      toast.error("Failed to save documents");
      return false;
    }
  };
  // Save personal data
  const savePersonalData = async (data: any) => {
    const id = await ensureVerification();
    if (!id) {
      setPendingSaveData(data);
      setPendingSaveType("personal");
      return false;
    }

    try {
      const { error } = await supabase
        .from("verification_personal")
        .upsert({
          verification_id: id,
          full_name: data.full_name,
          national_id: data.national_id,
          date_of_birth: data.date_of_birth,
          phone_number: data.phone_number,
          email: data.email,
          residential_address: data.residential_address,
          city: data.city,
          postal_code: data.postal_code,
          country: data.country,
        });

      if (error) throw error;

      await supabase
        .from("merchant_verifications")
        .update({ current_step: 4, updated_at: new Date().toISOString() })
        .eq("id", id);

      setPersonalData(data);
      setDeliveryData(prev => ({ ...prev, recipient_name: data.full_name || "" }));
      addCompletedStep(3);
      setCurrentStep(4);
      toast.success("Personal information saved successfully");
      return true;
    } catch (error) {
      console.error("Error saving personal data:", error);
      toast.error("Failed to save personal information");
      return false;
    }
  };
  // Process pending saves when verificationId becomes available
  useEffect(() => {
    const processPendingSave = async () => {
      if (!verificationId || !pendingSaveData || !pendingSaveType) return;


      try {
        if (pendingSaveType === "documents") {
          await saveDocumentsData(pendingSaveData);
        } else if (pendingSaveType === "personal") {
          await savePersonalData(pendingSaveData);
        }
      } finally {
        setPendingSaveData(null);
        setPendingSaveType(null);
      }
    };

    processPendingSave();
  }, [verificationId]);
  const fetchShippingMethodsByCountry = useCallback(async (countryCode: string) => {
    if (!countryCode) return;
    try {
      setLoadingShippingMethods(true)
      const { data: shippingData, error } = await supabase
        .from("shipping_methods")
        .select("*")
        .eq("is_active", true)
        .or(`country_code.eq.${countryCode},country_code.is.null`)
        .order("price", { ascending: true });
      if (error) throw error;

      if (shippingData && shippingData.length > 0) {
        setShippingMethods(shippingData as ShippingMethod[]);
        setSelectedShippingMethodId(shippingData[0].id);
      } else {
        setShippingMethods([]);
        setSelectedShippingMethodId("");
        toast.warning("No shipping methods available for your country");
      }
    } catch (error) {
      console.error("Error fetching shipping methods:", error);
      toast.error("Failed to load shipping methods");
    } finally {
      setLoadingShippingMethods(false);
    }
  }, []);
  const handleSelectAddress = async (address: UserAddress) => {
    setSelectedAddressId(address.id);

    const newCountry = address.country;
    if (newCountry && newCountry !== selectedCountry) {
      setSelectedCountry(newCountry);
      await fetchShippingMethodsByCountry(newCountry);
    } else if (newCountry && !selectedCountry) {
      setSelectedCountry(newCountry);
      await fetchShippingMethodsByCountry(newCountry);
    }
  };

  useEffect(() => {
    const loadInitialData = async () => {
      setLoading(true);
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          router.push("/log-in");
          return;
        }
        const { data: addressData, error: addressError } = await supabase
          .from("user_addresses")
          .select("*")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false });

        if (addressError) {
          console.error("Error loading addresses:", addressError);
          toast.error("Failed to load addresses");
          return;
        }

        if (addressData && addressData.length > 0) {
          setAddresses(addressData as UserAddress[]);

          const firstAddress = addressData[0];
          setSelectedAddressId(firstAddress.id);

          if (firstAddress.country) {
            setSelectedCountry(firstAddress.country);
            await fetchShippingMethodsByCountry(firstAddress.country);
          }
        }
      } catch (error) {
        console.error("Load error:", error);
        toast.error("Failed to load data");
      } finally {
        setLoading(false);
      }
    };

    loadInitialData();
  }, [fetchShippingMethodsByCountry]);

  useEffect(() => {
    if (!selectedAddressId || addresses.length === 0) return;

    const selected = addresses.find(a => a.id === selectedAddressId);
    if (!selected?.country) return;

    if (selected.country !== selectedCountry) {
      setSelectedCountry(selected.country);
      fetchShippingMethodsByCountry(selected.country);
    }
  }, [addresses, selectedAddressId]);
    useEffect(() => {
    if (!selectedAddressId || addresses.length === 0) return;

    const selected = addresses.find(a => a.id === selectedAddressId);
    if (!selected?.country) return;

    if (selected.country !== selectedCountry) {
      setSelectedCountry(selected.country);
      fetchShippingMethodsByCountry(selected.country);
    }
  }, [addresses, selectedAddressId]);
  // ============ COMPUTED VALUES ============
  const selectedShipping = useMemo(() => shippingMethods.find(s => s.id === selectedShippingMethodId), [shippingMethods, selectedShippingMethodId]);
  const selectedAddress = useMemo(() => addresses.find(a => a.id === selectedAddressId), [addresses, selectedAddressId]);

  // ============ PRICE CALCULATION HELPER ============
  const calculateFinalPrice = (shippingCost: number = 0) => {
    if (!productData?.price) {
      return {
        base: 0,
        unitPrice: 0,
        subtotal: 0,
        discount: 0,
        discountAmount: 0,
        priceAfterDiscount: 0,
        taxPercent: 0,
        taxAmount: 0,
        vatePercent: 0,
        vateAmount: 0,
        interestPercent: 0,
        interestAmount: 0,
        shipping: 0,
        final: 0,
      };
    }

    // 1. حساب السعر الأساسي
    const colorPrice = color?.price || 0;
    const variantPrice = varient?.price || 0;
    const unitPrice = (productData.price || 0) + colorPrice + variantPrice;
    const subtotal = unitPrice * quantity;

    // 2. الخصم
    const discountPercent = (productData?.discount as number) || 0;
    const discountAmount = subtotal * (discountPercent / 100);
    const priceAfterDiscount = subtotal - discountAmount;

    // 3. الضريبة (Tax) - تُطبق على السعر بعد الخصم
    const taxPercent = ((productData as any)?.taxes || 0) as number;
    const taxAmount = priceAfterDiscount * (taxPercent / 100);

    // 4. القيمة المضافة (VAT) - تُطبق على السعر بعد الخصم + Tax
    const vatePercent = ((productData as any)?.vate || 0) as number;
    const priceForVat = priceAfterDiscount + taxAmount;
    const vateAmount = priceForVat * (vatePercent / 100);

    // 5. الفائدة (Interest) - تُطبق على السعر بعد الخصم فقط ✅
    const interestPercent = (installmentData?.installment_plans?.interest_rate || customPlans?.[0]?.interest_rate || 0) as number;
    const interestAmount = priceAfterDiscount * (interestPercent / 100);

    // 6. المجموع النهائي = السعر بعد الخصم + Tax + VAT + Interest + Shipping
    const finalPrice = priceAfterDiscount + taxAmount + vateAmount + interestAmount + shippingCost;

    return {
      base: subtotal,
      unitPrice: unitPrice,
      subtotal: subtotal,
      discount: discountPercent,
      discountAmount,
      priceAfterDiscount,
      taxPercent,
      taxAmount,
      vatePercent,
      vateAmount,
      interestPercent,
      interestAmount,
      shipping: shippingCost,
      final: finalPrice,
    };
  };

  const finalPrice = useMemo(
    () => calculateFinalPrice(selectedShipping?.price || 0),
    [productData, selectedShipping?.price, color, varient, quantity, installmentData, customPlans]
  );

  // ============ CALCULATE MONTHLY PAYMENT ============
  const calculateMonthlyPayment = () => {
    if (!productData?.price || !finalPrice) return null;

    const totalPrice = finalPrice.final;

    const plan = installmentData?.installment_plans;
    if (plan) {
      const depositAmount = (totalPrice * plan.Deposit) / 100;

      const remaining = totalPrice - depositAmount;

      const monthly = remaining / plan.months;

      return {
        deposit: depositAmount,
        monthly: monthly,
        total: totalPrice,
        totalInterest: finalPrice.interestAmount,
        totalPayments: plan.months,
      };
    }

    if (customPlans && customPlans[0]) {
      const customPlan = customPlans[0];
      const depositAmount = (totalPrice * customPlan.deposit) / 100;
      const remaining = totalPrice - depositAmount;
      const monthly = remaining / customPlan.months;

      return {
        deposit: depositAmount,
        monthly: monthly,
        total: totalPrice,
        totalInterest: finalPrice.interestAmount,
        totalPayments: customPlan.months,
      };
    }

    return null;
  };

  const calculations = calculateMonthlyPayment();

  // ============ HANDLERS ============
  const handleSaveAddress = async () => {
    if (!addressForm.label || !addressForm.address_line_1 || !addressForm.city || !addressForm.country || !addressForm.phone) {
      toast.error("Please fill in required fields");
      return;
    }

    setSavingAddress(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast.error("Please log in");
        return;
      }

      if (editingAddress) {
        const { error } = await supabase
          .from("user_addresses")
          .update({ ...addressForm, updated_at: new Date().toISOString() })
          .eq("id", editingAddress.id);
        if (error) throw error;
        toast.success("Address updated");
      } else {
        const { error } = await supabase
          .from("user_addresses")
          .insert({ ...addressForm, user_id: user.id, created_at: new Date().toISOString() });
        if (error) throw error;
        toast.success("Address added");
      }

      const { data: addressData } = await supabase
        .from("user_addresses")
        .select("*")
        .eq("user_id", user.id);
      setAddresses(addressData || []);
      setShowAddressForm(false);
      setEditingAddress(null);
      setAddressForm({
        label: "",
        address_line_1: "",
        address_line_2: "",
        city: "",
        state: "",
        country: "",
        phone: "",
        another_phone: "",
        area: "",
        street: "",
        building: "",
        notes: "",
      });
    } catch (error) {
      console.error(error);
      toast.error("Failed to save address");
    } finally {
      setSavingAddress(false);
    }
  };

  const handleEditAddress = (address: UserAddress) => {
    setEditingAddress(address);
    setAddressForm({
      label: address.label || "",
      address_line_1: address.address_line_1 || "",
      address_line_2: address.address_line_2 || "",
      city: address.city || "",
      state: address.state || "",
      country: address.country || "",
      phone: address.phone || "",
      another_phone: address.another_phone || "",
      area: address.area || "",
      street: address.street || "",
      building: address.building || "",
      notes: address.notes || "",
    });
    setShowAddressForm(true);
  };

  const handleDeliverySave = async () => {
    if (!selectedAddressId) {
      toast.error("Please select a delivery address");
      return;
    }
    if (!selectedShippingMethodId) {
      toast.error("Please select a shipping method");
      return;
    }
    const id = await ensureVerification();
    if (!id) return;

    setSavingDelivery(true);
    try {
      await supabase
        .from("merchant_verifications")
        .update({
          current_step: 5,
          delivery_data: deliveryData,
          updated_at: new Date().toISOString()
        })
        .eq("id", id);

      addCompletedStep(4);
      setCurrentStep(5);
      toast.success("Delivery details saved");
    } catch (error) {
      console.error(error);
      toast.error("Failed to save delivery details");
    } finally {
      setSavingDelivery(false);
    }
  };

  const handleProceedToPayment = async () => {
    if (!productData || !calculations || !finalPrice) return;
    if (!selectedAddressId || !selectedShippingMethodId) {
      toast.error("Please select shipping method and delivery address");
      return;
    }

    setProcessingPayment(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast.error("Please log in");
        return;
      }

      let currentVerificationId = verificationId;
      if (!currentVerificationId) {
        currentVerificationId = await createVerification();
        if (!currentVerificationId) throw new Error("Failed to create verification");
        setVerificationId(currentVerificationId);
      }

      await supabase
        .from("merchant_verifications")
        .update({
          delivery_data: deliveryData,
          updated_at: new Date().toISOString()
        })
        .eq("id", currentVerificationId);

      const totalPrice = finalPrice.final;
      const depositAmount = calculations.deposit;
      const monthlyPayment = calculations.monthly;

      const planId = installmentData?.installment_plans?.id || customPlans?.[0]?.id || "";
      const planName = installmentData?.installment_plans?.name || customPlans?.[0]?.name || "Custom Plan";
      const planMonths = installmentData?.installment_plans?.months || customPlans?.[0]?.months || 0;
      const planDeposit = installmentData?.installment_plans?.Deposit || customPlans?.[0]?.deposit || 0;

      const response = await fetch("/api/verification/create-payment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          verificationId: currentVerificationId,
          user_id: user.id,
          productData: {
            id: productData.id,
            colorId: color?.id,
            varientId: varient?.id,
            quantity: quantity || 1,
            shippingMethodId: selectedShippingMethodId,
            name: productData.name,
            price: productData.price,
            main_image: productData.main_image,
          },
          installmentData: {
            id: planId,
            plan_name: planName,
            months: planMonths,
            deposit_percentage: planDeposit,
          },
          priceData: {
            totalPrice: totalPrice,
            depositAmount: depositAmount,
            monthlyPayment: monthlyPayment,
            totalInterest: finalPrice.interestAmount,
            taxAmount: finalPrice.taxAmount,
            vatAmount: finalPrice.vateAmount,
            shippingCost: selectedShipping?.price || 0,
            discount: finalPrice.discountAmount,
          },
          personalData,
          deliveryData,
          addressId: selectedAddressId,
          shippingMethodId: selectedShippingMethodId,
        }),
      });

      const data = await response.json();

      if (data.url) {
        window.location.href = data.url;
      } else {
        throw new Error("No payment URL received");
      }
    } catch (error) {
      console.error("Payment error:", error);
      toast.error("Failed to initiate payment. Please try again.");
    } finally {
      setProcessingPayment(false);
    }
  };

  const goToStep = (step: number) => {
    if (step === 1 || step <= currentStep || completedSteps.includes(step - 1)) {
      setCurrentStep(step);
    }
  };

  const isStepCompleted = (stepNumber: number) => completedSteps.includes(stepNumber);
  const planDeposit = installmentData?.installment_plans?.Deposit ?? customPlans?.[0]?.deposit ?? 0;
  const planMonths = installmentData?.installment_plans?.months ?? customPlans?.[0]?.months ?? 0;
  const planName = installmentData?.installment_plans?.name || customPlans?.[0]?.name || "Custom Plan";
  const showPlanDetails = true;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }
  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/5 via-background to-background pt-24 pb-16">
      <div className="max-w-5xl mx-auto px-4 md:px-8">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-4xl md:text-5xl font-black text-primary tracking-tight">
            {t("completeOrder")}
          </h1>
          <p className="text-on-surface-variant mt-3 max-w-2xl mx-auto flex lg:items-center lg:justify-center">
            {t("pleaseComplete")} <span className="font-bold text-lg text-primary ml-1"><Translate text={planName} /></span>
          </p>
        </div>

        {/* Installment Plan Summary */}
        {showPlanDetails && calculations && (
          <div className="max-w-2xl mx-auto mb-8">
            <div className="bg-gradient-to-r from-primary/5 to-primary/2 rounded-2xl p-6 border border-primary/20 shadow-sm">
              {/* Header */}
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-primary/10">
                <h3 className="font-bold text-primary flex items-center gap-2">
                  <CreditCard className="w-5 h-5" />
                  <Translate text={planName} />
                </h3>
                <Badge className="bg-primary/10 text-primary border-primary/20">
                  {planMonths || installmentData?.installment_plans?.months || 0} Months
                </Badge>
              </div>

              <div className="flex gap-5 items-start w-full justify-between flex-wrap">
                {/* Product Image */}
                <div className="relative h-24 w-24 rounded-xl overflow-hidden border border-primary/20 flex-shrink-0">
                  <Image
                    src={productData?.main_image || ""}
                    fill
                    alt="product"
                    className="object-cover"
                  />
                </div>

                {/* Price Breakdown */}
                <div className="flex-1 space-y-3">
                  {/* Product & Options */}
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div>
                      <p className="text-[10px] text-foreground/40 uppercase tracking-wider">Product</p>
                      <p className="font-medium text-foreground truncate">{productData?.name || "N/A"}</p>
                    </div>
                    {color && color.name && (
                      <div>
                        <p className="text-[10px] text-foreground/40 uppercase tracking-wider">Color</p>
                        <div className="flex items-center gap-2">
                          <div
                            className="w-4 h-4 rounded-full border border-border"
                            style={{ backgroundColor: color.code || "#d2d2d0" }}
                          />
                          <span className="text-sm">{color.name}</span>
                        </div>
                      </div>
                    )}
                    {varient && varient.name && (
                      <div>
                        <p className="text-[10px] text-foreground/40 uppercase tracking-wider">Variant</p>
                        <p className="text-sm font-medium">{varient.name}</p>
                      </div>
                    )}
                    {quantity > 0 && (
                      <div>
                        <p className="text-[10px] text-foreground/40 uppercase tracking-wider">Quantity</p>
                        <p className="text-sm font-medium">× {quantity}</p>
                      </div>
                    )}
                  </div>
                  {/* Price Calculations */}
                  <div className=" rounded-xl p-3 space-y-1.5">
                    {/* Unit Price */}
                    <div className="flex justify-between text-xs">
                      <span className="text-foreground/50">Unit Price</span>
                      <span className="font-medium">{formatAed(finalPrice.base / quantity, locale)}</span>
                    </div>
                    {/* Subtotal */}
                    <div className="flex justify-between text-xs">
                      <span className="text-foreground/50">Subtotal ({quantity} × {formatAed(finalPrice.base / quantity, locale)})</span>
                      <span className="font-medium">{formatAed(finalPrice.base, locale)}</span>
                    </div>
                    {/* Discount */}
                    {finalPrice.discount > 0 && (
                      <div className="flex justify-between text-xs text-green-600">
                        <span>Discount ({finalPrice.discount}%)</span>
                        <span>- {formatAed(finalPrice.discountAmount, locale)}</span>
                      </div>
                    )}
                    {/* Tax */}
                    {finalPrice.taxAmount > 0 && (
                      <div className="flex justify-between text-xs text-primary">
                        <span>Tax ({finalPrice.taxPercent}%)</span>
                        <span>+ {formatAed(finalPrice.taxAmount, locale)}</span>
                      </div>
                    )}
                    {/* VAT */}
                    {finalPrice.vateAmount > 0 && (
                      <div className="flex justify-between text-xs text-primary">
                        <span>VAT ({finalPrice.vatePercent}%)</span>
                        <span>+ {formatAed(finalPrice.vateAmount, locale)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-xs">
                      <span className="text-foreground/50">Monthly Payment</span>
                      <span className="font-semibold">{formatAed(calculations.monthly, locale)} / month</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-foreground/50">Interest Rate</span>
                      <span className="font-semibold">{installmentData?.installment_plans?.interest_rate || customPlans?.[0]?.interest_rate || 0}%</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-foreground/50">Total Interest</span>
                      <span className="font-semibold">{formatAed(calculations.totalInterest, locale)}</span>
                    </div>

                    {/* Shipping */}
                    {finalPrice.shipping > 0 && currentStep >= 4 && (
                      <div className="flex justify-between text-xs text-blue-600">
                        <span>Shipping</span>
                        <span>+ {formatAed(finalPrice.shipping, locale)}</span>
                      </div>
                    )}

                    {/* Divider */}
                    <div className="border-t border-border/30 my-1" />
                    <div className="flex justify-between text-xs">
                      <span className="text-foreground text-sm">Down Payment ({planDeposit || installmentData?.installment_plans?.Deposit || 0}%)</span>
                      <span className="font-semibold text-primaryv text-sm">{formatAed(calculations.deposit, locale)}</span>
                    </div>
                    {/* Total */}
                    <div className="flex justify-between text-sm font-bold">
                      <span>Total to Pay</span>
                      <span className="text-primary">{formatAed(calculations.total, locale)}</span>
                    </div>
                  </div>

                  {/* Installment Details */}

                </div>
              </div>
            </div>
          </div>
        )}

        {/* Step Progress */}
        <div className="mb-12">
          <div className="grid grid-cols-3 md:flex md:items-center md:justify-between max-w-3xl mx-auto gap-4 md:gap-0">
            {steps.map((step, idx) => (
              <div
                key={step.number}
                className="flex flex-col items-center gap-2 cursor-pointer relative"
                onClick={() => goToStep(step.number)}
              >
                <div className={`w-12 h-12 rounded-full flex items-center justify-center transition-all duration-300 ${currentStep >= step.number
                  ? (isStepCompleted(step.number)
                    ? "bg-green-500 text-white shadow-lg"
                    : "bg-primary text-white shadow-lg")
                  : "bg-gray-200 text-gray-500"
                  }`}>
                  {isStepCompleted(step.number) ? (
                    <CheckCircle className="w-6 h-6" />
                  ) : (
                    <step.icon className="w-5 h-5" />
                  )}
                </div>

                <div className="text-center">
                  <span className={`text-[10px] md:text-[11px] font-bold uppercase tracking-wider ${currentStep >= step.number ? "text-primary" : "text-gray-400"
                    }`}>
                    {step.title}
                  </span>
                  <p className="text-[8px] md:text-[10px] text-foreground/50 hidden sm:block">
                    {step.description}
                  </p>
                </div>

                {/* Connector Line - يظهر فقط في Desktop */}
                {idx < steps.length - 1 && (
                  <div className={`hidden md:block absolute -right-[calc(50%-1.5rem)] top-5 w-full h-[2px] ${currentStep > step.number ? "bg-primary" : "bg-gray-200"
                    }`} style={{ width: "calc(100% - 3rem)" }} />
                )}
              </div>
            ))}
          </div>

          {/* Mobile Progress Indicator */}
          <div className="md:hidden mt-6 px-4">
            <div className="flex justify-between text-[10px] text-muted-foreground mb-1">
              <span>Step {currentStep} of {steps.length}</span>
              <span>{Math.round(((currentStep - 1) / (steps.length - 1)) * 100)}%</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-1.5">
              <div
                className="bg-primary rounded-full h-1.5 transition-all duration-300"
                style={{ width: `${((currentStep - 1) / (steps.length - 1)) * 100}%` }}
              />
            </div>
          </div>
        </div>

        {/* Step 1: Face Photo */}
        {currentStep === 1 && (
          <div className="max-w-3xl mx-auto space-y-8">
            <div className="text-center mb-6">
              <h2 className="text-2xl font-bold text-primary">{t("faceVerification")}</h2>
              <p className="text-foreground/60 mt-2">{t("uploadClearPhoto")}</p>
            </div>
            <FaceVerification
              onComplete={async (videoUrl, verificationData) => {
                setSavingFace(true);
                const success = await saveFaceData(videoUrl, verificationData);
                if (success) {
                  setFaceImage(videoUrl);
                  setFaceData(verificationData);
                  addCompletedStep(1);
                  setCurrentStep(2);
                }
                setSavingFace(false);
              }}
              initialVideo={faceImage}
              verificationId={verificationId || undefined}
            />
            {savingFace && (
              <div className="flex justify-center">
                <Loader2 className="w-6 h-6 animate-spin text-primary" />
                <span className="ml-2 text-primary">Saving...</span>
              </div>
            )}
          </div>
        )}

        {/* Step 2: Documents */}
        {currentStep === 2 && (
          <div className="max-w-3xl mx-auto space-y-8">
            <div className="text-center mb-6">
              <h2 className="text-2xl font-bold text-primary">{t("documentUpload")}</h2>
              <p className="text-foreground/60 mt-2">{t("uploadIdDocuments")}</p>
            </div>
            <DocumentsUpload
              onSave={async (data) => {
                setSavingDocuments(true);
                await saveDocumentsData(data);
                setSavingDocuments(false);
              }}
              initialData={documentsData}
              verificationId={verificationId || undefined}
            />
            {savingDocuments && (
              <div className="flex justify-center">
                <Loader2 className="w-6 h-6 animate-spin text-primary" />
                <span className="ml-2 text-primary">Saving...</span>
              </div>
            )}
          </div>
        )}

        {/* Step 3: Personal Info */}
        {currentStep === 3 && (
          <div className="max-w-3xl mx-auto space-y-8">
            <div className="text-center mb-6">
              <h2 className="text-2xl font-bold text-primary">{t("personalInformation")}</h2>
              <p className="text-foreground/60 mt-2">{t("provideYourDetails")}</p>
            </div>
            <PersonalInfo
              onSave={async (data) => {
                setSavingPersonal(true);
                await savePersonalData(data);
                setSavingPersonal(false);
              }}
              initialData={personalData}
              verificationId={verificationId}
            />
            {savingPersonal && (
              <div className="flex justify-center">
                <Loader2 className="w-6 h-6 animate-spin text-primary" />
                <span className="ml-2 text-primary">Saving...</span>
              </div>
            )}
          </div>
        )}

        {/* Step 4: Delivery Info */}
        {currentStep === 4 && (
          <div className="max-w-3xl mx-auto space-y-8">
            {/* Shipping Methods */}
            <Card className="border-primary/10 shadow-sm">
              <CardContent className="p-6">
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <Truck className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <h2 className="text-lg font-black text-black">{t("shippingMethod")}</h2>
                    <p className="text-xs text-muted-foreground">{t("selectShippingMethod")}</p>
                  </div>
                </div>


                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {loadingShippingmehtods ? (
                    <>
                      <div className="rounded-xl border-2 border-border/50 p-4">
                        <div className="flex items-start justify-between">
                          <div className="flex-1 space-y-2">
                            <Skeleton className="h-5 w-32" />
                            <Skeleton className="h-3 w-24" />
                          </div>
                          <Skeleton className="h-5 w-20" />
                        </div>
                      </div>
                      <div className="rounded-xl border-2 border-border/50 p-4">
                        <div className="flex items-start justify-between">
                          <div className="flex-1 space-y-2">
                            <Skeleton className="h-5 w-36" />
                            <Skeleton className="h-3 w-28" />
                          </div>
                          <Skeleton className="h-5 w-20" />
                        </div>
                      </div>
                    </>
                  ) : shippingMethods.length === 0 ? (
                    <div className="col-span-2 text-center py-8 text-muted-foreground">
                      <Truck className="w-12 h-12 mx-auto mb-3 opacity-30" />
                      <p>{t("noShippingMethods") || "No shipping methods available for your country"}</p>
                      <p className="text-xs mt-1">{t("contactSupport") || "Please contact support for assistance"}</p>
                    </div>
                  ) : (
                    shippingMethods.map((method) => {
                      const getEstimatedDeliveryText = () => {
                        const hasMinMax = method.estimated_days_min && method.estimated_days_max;
                        const hasSingleDays = method.estimated_days && !method.estimated_days_min;

                        if (hasMinMax) {
                          // عند وجود min و max (مثال: 5-7 أيام)
                          if (method.estimated_days_min === method.estimated_days_max) {
                            return `${method.estimated_days_min} ${method.estimated_days_min > 1 ? t("days") || "days" : t("day") || "day"}`;
                          }
                          return `${method.estimated_days_min}-${method.estimated_days_max} ${t("days") || "days"}`;
                        }

                        if (hasSingleDays) {
                          // عند وجود estimated_days فقط (مثال: 5 أيام)
                          if (method.estimated_days == null) {
                            return "-";
                          }

                          return `${method.estimated_days} ${method.estimated_days > 1
                              ? t("days") || "days"
                              : t("day") || "day"
                            }`;
                        }

                        return null;
                      };

                      const getExpectedDateRange = () => {
                        const today = new Date();
                        const minDays = method.estimated_days_min || method.estimated_days || 0;
                        const maxDays = method.estimated_days_max || method.estimated_days || 0;

                        if (minDays === 0 && maxDays === 0) return null;

                        const minDate = new Date(today);
                        minDate.setDate(today.getDate() + minDays);

                        const maxDate = new Date(today);
                        maxDate.setDate(today.getDate() + maxDays);

                        // تنسيق التاريخ (مثال: "Apr 30, 2026")
                        const formatDate = (date: Date) => {
                          return date.toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                            year: "numeric"
                          });
                        };

                        if (minDays === maxDays) {
                          return formatDate(minDate);
                        }

                        return `${formatDate(minDate)} - ${formatDate(maxDate)}`;
                      };

                      const deliveryText = getEstimatedDeliveryText();
                      const expectedDateRange = getExpectedDateRange();

                      return (
                        <div
                          key={method.id}
                          className={cn(
                            "cursor-pointer rounded-xl border-2 p-4 transition-all",
                            selectedShippingMethodId === method.id
                              ? "border-primary bg-primary/5 shadow-md"
                              : "border-border hover:border-primary/30"
                          )}
                          onClick={() => setSelectedShippingMethodId(method.id)}
                        >
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              {/* اسم طريقة الشحن */}
                              <p className="font-black text-black">
                                <Translate text={method.name} />
                              </p>

                              {/* المدة المتوقعة بالأيام */}
                              {deliveryText && (
                                <div className="flex items-center gap-1 mt-1.5">
                                  <Truck className="w-3.5 h-3.5 text-muted-foreground" />
                                  <p className="text-xs text-muted-foreground">
                                    {t("estimatedDelivery") || "Estimated delivery"}: {deliveryText}
                                  </p>
                                </div>
                              )}

                              {/* تاريخ الوصول المتوقع (مثال: "Arrives Apr 30 - May 7, 2026") */}
                              {expectedDateRange && (
                                <div className="flex items-center gap-1 mt-1">
                                  <Calendar className="w-3 h-3 text-primary/70" />
                                  <p className="text-xs text-primary/80 font-medium">
                                    {t("arrivesBy") || "Arrives"}: {expectedDateRange}
                                  </p>
                                </div>
                              )}

                              {/* وصف إضافي إذا وجد */}
                              {method.description && (
                                <p className="text-xs text-muted-foreground mt-2">
                                  {method.description}
                                </p>
                              )}
                            </div>

                            {/* السعر */}
                            <div className="text-right">
                              <p className="font-black text-primary text-lg">
                                {formatAed(method.price, "en")}
                              </p>
                              {selectedShippingMethodId === method.id && (
                                <div className="mt-2 flex justify-end">
                                  <div className="w-5 h-5 rounded-full bg-primary flex items-center justify-center">
                                    <Check className="w-3 h-3 text-white" />
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

              </CardContent>
            </Card>

            {/* Delivery Address Section */}
            <Card className="border-primary/10 shadow-sm">
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                      <MapPin className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <h2 className="text-lg font-black text-black">{t("deliveryAddress")}</h2>
                      <p className="text-xs text-muted-foreground">{t("selectOrAddAddress")}</p>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-full border-primary/30 hover:bg-primary/10 text-black"
                    onClick={() => {
                      setEditingAddress(null);
                      setAddressForm({
                        label: "",
                        address_line_1: "",
                        address_line_2: "",
                        city: "",
                        state: "",
                        country: "",
                        phone: "",
                        another_phone: "",
                        area: "",
                        street: "",
                        building: "",
                        notes: "",
                      });
                      setShowAddressForm(true);
                    }}
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    {t("addNewAddress")}
                  </Button>
                </div>

                {!showAddressForm && addresses.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {addresses.map((address) => (
                      <div
                        key={address.id}
                        className={cn(
                          "cursor-pointer rounded-xl border-2 p-4 transition-all",
                          selectedAddressId === address.id
                            ? "border-primary bg-primary/5"
                            : "border-border hover:border-primary/30"
                        )}
                        onClick={() => handleSelectAddress(address)}
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-2">
                              {address.label === "Home" ? (
                                <Building2 className="w-4 h-4 text-primary" />
                              ) : address.label === "Office" ? (
                                <Landmark className="w-4 h-4 text-primary" />
                              ) : (
                                <MapPin className="w-4 h-4 text-primary" />
                              )}
                              <p className="font-black text-black">{address.label || "Home"}</p>
                              {selectedAddressId === address.id && (
                                <Badge className="bg-primary/20 text-primary text-[8px] border-none">{t("selected")}</Badge>
                              )}
                            </div>
                            <p className="text-sm">{address.address_line_1}</p>
                            {address.address_line_2 && <p className="text-sm text-muted-foreground">{address.address_line_2}</p>}
                            <p className="text-sm">{address.city}, {address.country}</p>
                            {address.phone && (
                              <p className="text-xs text-muted-foreground mt-2 flex items-center gap-1">
                                <Phone className="w-3 h-3" /> {address.phone}
                              </p>
                            )}
                          </div>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 rounded-full hover:bg-primary/10"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleEditAddress(address);
                            }}
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                            </svg>
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {!showAddressForm && addresses.length === 0 && (
                  <div className="text-center py-8 border-2 border-dashed border-primary/20 rounded-xl">
                    <MapPin className="w-12 h-12 text-primary/30 mx-auto mb-3" />
                    <p className="text-muted-foreground">{t("noAddressesSaved")}</p>
                    <Button variant="link" onClick={() => setShowAddressForm(true)} className="text-primary">
                      {t("addYourFirstAddress")}
                    </Button>
                  </div>
                )}

                {showAddressForm && (
                  <div className="border-2 border-primary/20 rounded-xl p-6 mt-4 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="font-black text-lg text-black">{editingAddress ? t("editAddress") : t("newAddress")}</h3>
                      <Button variant="ghost" size="icon" className="rounded-full" onClick={() => { setShowAddressForm(false); setEditingAddress(null); }}>
                        <X className="w-4 h-4" />
                      </Button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label className="text-black">{t("addressLabel")} *</Label>
                        <Input
                          placeholder={t("addressLabelPlaceholder")}
                          value={addressForm.label || ""}
                          onChange={(e) => setAddressForm({ ...addressForm, label: e.target.value })}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-black">{t("phoneNumber")} *</Label>
                        <PhoneInput
                          defaultCountry="ae"
                          value={addressForm.phone || ""}
                          onChange={(phone) => setAddressForm({ ...addressForm, phone })}
                          className="w-full"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-black">{t("country")} *</Label>
                        <select
                          value={addressForm.country || ""}
                          onChange={(e) => setAddressForm({ ...addressForm, country: e.target.value })}
                          className="w-full p-3 rounded-xl text-black  border-2 border-primary/20 bg-background focus:border-primary/40 outline-none transition-all"
                        >
                          <option value="">{t("countryPlaceholder")}</option>
                          {countriesArray.map((c) => (
                            <option key={c.code} value={c.code}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-2">
                        <Label className="text-black">{t("city")} *</Label>
                        <Input
                          placeholder={t("cityPlaceholder")}
                          value={addressForm.city || ""}
                          onChange={(e) => setAddressForm({ ...addressForm, city: e.target.value })}
                        />
                      </div>
                      <div className="space-y-2 md:col-span-2">
                        <Label className="text-black">{t("addressLine1")} *</Label>
                        <Input
                          placeholder={t("addressLine1Placeholder")}
                          value={addressForm.address_line_1 || ""}
                          onChange={(e) => setAddressForm({ ...addressForm, address_line_1: e.target.value })}
                        />
                      </div>
                      <div className="space-y-2 md:col-span-2">
                        <Label className="text-black">{t("notes")}</Label>
                        <Textarea
                          className="border border-secondary"
                          placeholder={t("additionalInstructions")}
                          value={addressForm.notes || ""}
                          onChange={(e) => setAddressForm({ ...addressForm, notes: e.target.value })}
                          rows={2}
                        />
                      </div>
                    </div>
                    <div className="flex gap-3 pt-2">
                      <Button onClick={handleSaveAddress} disabled={savingAddress} className="flex-1 p-4 bg-primary hover:bg-primary/90">
                        {savingAddress ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4 ml-2" />}
                        {savingAddress ? "Saving..." : (editingAddress ? t("updateAddress") : t("saveAddress"))}
                      </Button>
                      <Button variant="destructive" onClick={() => { setShowAddressForm(false); setEditingAddress(null); }}>
                        {t("cancel")}
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Order Summary */}
            <Card className="border-primary/20 shadow-lg">
              <CardContent className="p-6 space-y-4">
                {/* Header */}
                <div className="flex items-center gap-3 pb-3 border-b border-border/50">
                  <ShoppingBag className="w-5 h-5 text-primary" />
                  <h2 className="text-xl font-black text-primary">{t("orderSummary")}</h2>
                </div>

                {/* Product Info */}
                <div className="flex gap-3 items-center p-3 bg-primary/5 rounded-xl">
                  <div className="relative h-14 w-14 rounded-lg overflow-hidden border border-primary/20 flex-shrink-0">
                    <Image src={productData?.main_image || ""} fill alt="product" className="object-cover" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-sm truncate">{productData?.name}</p>
                    <div className="flex items-center gap-2 mt-1 flex-wrap">
                      {color?.name && (
                        <div className="flex items-center gap-1">
                          <div className="w-3 h-3 rounded-full border" style={{ backgroundColor: color.code || "#d2d2d0" }} />
                          <span className="text-xs text-muted-foreground">{color.name}</span>
                        </div>
                      )}
                      {varient?.name && (
                        <span className="text-xs text-muted-foreground border-l pl-2">{varient.name}</span>
                      )}
                      <span className="text-xs text-muted-foreground border-l pl-2">× {quantity}</span>
                    </div>
                  </div>
                </div>

                {/* Price Breakdown */}
                <div className="space-y-2">

                  {/* Unit & Subtotal */}
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Unit Price</span>
                    <span>{formatAed(finalPrice.base / quantity, locale)}</span>
                  </div>
                  {quantity > 1 && (
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Subtotal ({quantity} items)</span>
                      <span className="font-medium">{formatAed(finalPrice.base, locale)}</span>
                    </div>
                  )}

                  {/* Discount */}
                  {finalPrice.discount > 0 && (
                    <div className="flex justify-between text-sm text-green-600">
                      <span>Discount ({finalPrice.discount}%)</span>
                      <span>- {formatAed(finalPrice.discountAmount, locale)}</span>
                    </div>
                  )}

                  {/* Tax */}
                  {finalPrice.taxAmount > 0 && (
                    <div className="flex justify-between text-sm text-orange-500">
                      <span>Tax ({finalPrice.taxPercent}%)</span>
                      <span>+ {formatAed(finalPrice.taxAmount, locale)}</span>
                    </div>
                  )}

                  {/* VAT */}
                  {finalPrice.vateAmount > 0 && (
                    <div className="flex justify-between text-sm text-orange-500">
                      <span>VAT ({finalPrice.vatePercent}%)</span>
                      <span>+ {formatAed(finalPrice.vateAmount, locale)}</span>
                    </div>
                  )}

                  {/* Shipping */}
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Shipping</span>
                    {selectedShipping ? (
                      <span className="text-blue-600 font-medium">{formatAed(selectedShipping.price, locale)}</span>
                    ) : (
                      <span className="text-muted-foreground text-xs italic">Select address first</span>
                    )}
                  </div>

                  <Separator className="my-1" />

                  {/* Total */}
                  <div className="flex justify-between text-sm font-bold">
                    <span>Total Amount</span>
                    <span className="text-primary">{formatAed(finalPrice.final, locale)}</span>
                  </div>
                </div>

                {/* Installment Breakdown */}
                <div className="bg-primary/5 rounded-xl p-4 space-y-2">
                  <p className="text-xs font-bold text-primary uppercase tracking-wider mb-3">
                    Installment Plan — {planMonths} Months
                  </p>

                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Down Payment ({planDeposit}%)</span>
                    <span className="font-bold text-primary">{formatAed(calculations?.deposit || 0, locale)}</span>
                  </div>

                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Monthly Payment</span>
                    <span className="font-semibold">{formatAed(calculations?.monthly || 0, locale)} / mo</span>
                  </div>

                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Interest ({installmentData?.installment_plans?.interest_rate || customPlans?.[0]?.interest_rate || 0}%)</span>
                    <span>{formatAed(calculations?.totalInterest || 0, locale)}</span>
                  </div>

                  <Separator className="my-1 bg-primary/20" />

                  <div className="flex justify-between text-sm font-bold">
                    <span>Total to Pay</span>
                    <span className="text-primary">{formatAed(calculations?.total || 0, locale)}</span>
                  </div>
                </div>

                {/* Pay Today */}
                <div className="flex justify-between items-center p-4 bg-primary rounded-xl text-white">
                  <div>
                    <p className="text-xs opacity-80">{t("payToday")}</p>
                    <p className="text-2xl font-black">{formatAed(calculations?.deposit || 0, locale)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs opacity-80">Then</p>
                    <p className="text-sm font-bold">{formatAed(calculations?.monthly || 0, locale)}/mo</p>
                    <p className="text-xs opacity-70">for {planMonths} months</p>
                  </div>
                </div>

                {/* Remaining Note */}
                <p className="text-xs text-center text-muted-foreground">
                  {t("remainingAmountMessage", {
                    remainingAmount: (finalPrice.final - (calculations?.deposit || 0)).toFixed(2),
                    months: planMonths ?? 0,
                    monthlyAmount: calculations?.monthly ? calculations.monthly.toFixed(2) : "0",
                  })}
                </p>
              </CardContent>
            </Card>

            <div className="flex gap-4">
              <Button variant="outline" onClick={() => setCurrentStep(3)} className="flex-1 p-6 rounded-2xl gap-2">
                <ArrowLeft className="w-4 h-4" /> {t("back")}
              </Button>
              <Button
                onClick={handleDeliverySave}
                disabled={savingDelivery}
                className="flex-1 p-6 rounded-2xl gap-2 bg-primary text-white hover:bg-primary/90"
              >
                {savingDelivery ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
                {savingDelivery ? t("saving") : t("continueToReview")}
              </Button>
            </div>
          </div>
        )}

        {/* Step 5: Review & Payment */}
        {currentStep === 5 && (
          <div className="max-w-3xl mx-auto space-y-8">
            <div className="text-center">
              <h2 className="text-2xl font-bold text-primary">{t("reviewAndPayment")}</h2>
              <p className="text-foreground/60 mt-2">{t("reviewAllDetails")}</p>
            </div>

            <div className="grid gap-6">
              {/* Face Verification Review */}
              <Card className="border-primary/10">
                <CardContent className="p-6">
                  <h3 className="font-bold text-primary mb-4 flex items-center gap-2">
                    <Camera className="w-4 h-4" /> {t("faceVerification")}
                  </h3>
                  {faceImage ? (
                    <div className="flex items-center gap-4">
                      <div className="relative w-20 h-20 rounded-xl overflow-hidden border-2 border-primary/20">
                        <img src={faceImage} alt="Face" className="w-full h-full object-cover" />
                      </div>
                      <div>
                        <Badge className="bg-green-500/10 text-green-600 border-green-500/20">
                          <CheckCircle className="w-3 h-3 mr-1" /> {t("verified")}
                        </Badge>
                        <p className="text-xs text-foreground/50 mt-1">{t("facePhotoSaved")}</p>
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-red-500">{t("notCompleted")}</p>
                  )}
                </CardContent>
              </Card>

              {/* Documents Review */}
              <Card className="border-primary/10">
                <CardContent className="p-6">
                  <h3 className="font-bold text-primary mb-4 flex items-center gap-2">
                    <FileText className="w-4 h-4" /> {t("documentUpload")}
                  </h3>
                  {documentsData ? (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-foreground/60">{t("documentType")}:</span>
                        <span className="font-medium text-foreground/60">{t(`documents.${documentsData.document_type}`)}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-foreground/60">{t("documentNumber")}:</span>
                        <span className="font-medium text-foreground/60">{documentsData.document_number}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-foreground/60">{t("expiryDate")}:</span>
                        <span className="font-medium text-foreground/60">{new Date(documentsData.expiry_date).toLocaleDateString()}</span>
                      </div>
                      <div className="flex gap-3 mt-2">
                        {documentsData.front_image_url && (
                          <div className="relative w-16 h-16 rounded-lg overflow-hidden border">
                            <img src={documentsData.front_image_url} alt="Front" className="w-full h-full object-cover" />
                            <span className="absolute bottom-0 left-0 right-0 text-[8px] text-center bg-black/50 text-white">{t("front")}</span>
                          </div>
                        )}
                        {documentsData.back_image_url && (
                          <div className="relative w-16 h-16 rounded-lg overflow-hidden border">
                            <img src={documentsData.back_image_url} alt="Back" className="w-full h-full object-cover" />
                            <span className="absolute bottom-0 left-0 right-0 text-[8px] text-center bg-black/50 text-white">{t("back")}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-red-500">{t("notCompleted")}</p>
                  )}
                </CardContent>
              </Card>

              {/* Personal Info Review */}
              <Card className="border-primary/10">
                <CardContent className="p-6">
                  <h3 className="font-bold text-primary mb-4 flex items-center gap-2">
                    <User className="w-4 h-4" /> {t("personalInformation")}
                  </h3>
                  {personalData ? (
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div><span className="text-foreground/60">{t("fullName")}:</span> <span className="font-medium text-foreground/60">{personalData.full_name}</span></div>
                      <div><span className="text-foreground/60">{t("nationalIdNumber")}:</span> <span className="font-medium text-foreground/60">{personalData.national_id}</span></div>
                      <div><span className="text-foreground/60">{t("dateOfBirth")}:</span> <span className="font-medium text-foreground/60">{new Date(personalData.date_of_birth).toLocaleDateString()}</span></div>
                      <div><span className="text-foreground/60">{t("phoneNumber")}:</span> <span className="font-medium text-foreground/60">{personalData.phone_number}</span></div>
                      <div><span className="text-foreground/60">{t("emailAddress")}:</span> <span className="font-medium text-foreground/60">{personalData.email}</span></div>
                      <div><span className="text-foreground/60">{t("city")}:</span> <span className="font-medium text-foreground/60">{personalData.city}, {personalData.country}</span></div>
                    </div>
                  ) : (
                    <p className="text-sm text-red-500">{t("notCompleted")}</p>
                  )}
                </CardContent>
              </Card>

              {/* Delivery Info Review */}
              <Card className="border-primary/10">
                <CardContent className="p-6">
                  <h3 className="font-bold text-primary mb-4 flex items-center gap-2">
                    <Truck className="w-4 h-4" /> {t("deliveryInformation")}
                  </h3>
                  <div className="space-y-3">
                    <div className="flex justify-between text-sm">
                      <span className="text-foreground/60">{t("shippingMethod")}:</span>
                      <span className="font-medium text-foreground/60">{selectedShipping?.name} ({formatAed(selectedShipping?.price || 0, "en")})</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-foreground/60">{t("recipient")}:</span>
                      <span className="font-medium text-foreground/60">{deliveryData.recipient_name || personalData?.full_name}</span>
                    </div>
                    {selectedAddress && (
                      <>
                        <div className="flex justify-between text-sm">
                          <span className="text-foreground/60">{t("address")}:</span>
                          <span className="font-medium text-right text-foreground/60">{selectedAddress.address_line_1}, {selectedAddress.city}, {selectedAddress.country}</span>
                        </div>
                        {selectedAddress.phone && (
                          <div className="flex justify-between text-sm">
                            <span className="text-foreground/60">{t("phoneNumber")}:</span>
                            <span className="font-medium text-foreground/60">{selectedAddress.phone}</span>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Payment Summary */}
              <Card className="border-primary/20 shadow-lg">
                <CardContent className="p-6 space-y-4">
                  <div className="flex items-center gap-3 pb-2 border-b border-border/50">
                    <CreditCard className="w-5 h-5 text-primary" />
                    <h2 className="text-xl font-black text-primary">{t("paymentSummary")}</h2>
                  </div>

                  <div className="space-y-2">
                    {/* Unit Price */}
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Unit Price</span>
                      <span>{formatAed(finalPrice.base / quantity, locale)}</span>
                    </div>

                    {/* Subtotal */}
                    {quantity > 1 && (
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Subtotal ({quantity} items)</span>
                        <span className="font-medium">{formatAed(finalPrice.base, locale)}</span>
                      </div>
                    )}

                    {/* Discount */}
                    {finalPrice.discount > 0 && (
                      <div className="flex justify-between text-sm text-green-600">
                        <span>{t("discount")} ({finalPrice.discount}%)</span>
                        <span>- {formatAed(finalPrice.discountAmount, locale)}</span>
                      </div>
                    )}

                    {/* Tax */}
                    {finalPrice.taxAmount > 0 && (
                      <div className="flex justify-between text-sm text-orange-500">
                        <span>{t("taxes")} ({finalPrice.taxPercent}%)</span>
                        <span>+ {formatAed(finalPrice.taxAmount, locale)}</span>
                      </div>
                    )}

                    {/* VAT */}
                    {finalPrice.vateAmount > 0 && (
                      <div className="flex justify-between text-sm text-orange-500">
                        <span>{t("vat")} ({finalPrice.vatePercent}%)</span>
                        <span>+ {formatAed(finalPrice.vateAmount, locale)}</span>
                      </div>
                    )}

                    {/* Shipping */}
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">{t("shipping")}</span>
                      <span className="font-medium text-blue-600">
                        {formatAed(selectedShipping?.price || 0, locale)}
                      </span>
                    </div>

                    <Separator />

                    {/* Total */}
                    <div className="flex justify-between text-base font-bold">
                      <span>{t("totalAmount")}</span>
                      <span className="text-primary">{formatAed(finalPrice.final, locale)}</span>
                    </div>
                    {/* Installment */}
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Down Payment ({planDeposit}%)</span>
                      <span className="font-bold text-primary">{formatAed(calculations?.deposit || 0, locale)}</span>
                    </div>

                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Monthly × {planMonths}</span>
                      <span className="font-medium">{formatAed(calculations?.monthly || 0, locale)} / mo</span>
                    </div>
                  </div>

                  {/* Pay Today */}
                  <div className="flex justify-between items-center p-4 bg-primary rounded-xl text-white mt-2">
                    <span className="text-base font-black">{t("payToday")}</span>
                    <span className="text-2xl font-black">{formatAed(calculations?.deposit || 0, locale)}</span>
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="bg-amber-50 rounded-xl p-4 border border-amber-200">
              <p className="text-sm text-amber-800 flex gap-2">
                <CircleAlert className="w-5 h-5 flex-shrink-0" /> {t("confirmationMessage")}
              </p>
            </div>

            <div className="flex gap-4 flex-col md:flex-row flex-col-reverse justify-between items-center">
              <Button variant="outline" onClick={() => setCurrentStep(4)} className="flex-1 p-2 lg:p-6 rounded-2xl gap-2">
                <ArrowLeft className="w-4 h-4" /> {t("back")}
              </Button>
              <Button
                onClick={handleProceedToPayment}
                disabled={
                  processingPayment ||
                  !faceImage ||
                  !documentsData ||
                  !documentsData?.document_number ||
                  !personalData ||
                  !personalData?.full_name ||
                  !personalData?.national_id ||
                  !selectedAddressId ||
                  !selectedShippingMethodId
                }
                className="flex-1 p-6 rounded-2xl gap-2 disabled:bg-gray-300 disabled:cursor-not-allowed"
              >
                {processingPayment ? <Loader2 className="w-4 h-4 animate-spin" /> : <CreditCard className="w-4 h-4" />}
                {processingPayment ? t("processing") : `${t("payDeposit")} (${calculations?.deposit.toFixed(2)} AED)`}
              </Button>
            </div>

            <div className="mt-16 text-center border-t border-primary/10 pt-8">
              <p className="text-xs text-foreground/40">By using our installment plan, you agree to our Terms and Conditions policy.</p>
            </div>
          </div>
        )}

        <div className="mt-16 text-center border-t border-primary/10 pt-8">
          <p className="text-xs text-foreground/40">Your information is encrypted and secure. We take your privacy seriously.</p>
        </div>
      </div>
    </div>
  );
}