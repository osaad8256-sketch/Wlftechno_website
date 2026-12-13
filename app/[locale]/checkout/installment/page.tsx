// app/installment/page.tsx
"use client";

import { useState, useEffect } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { supabase } from "../../supabase-client";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AlertCircle, Home, RefreshCw, ShoppingBag, CreditCard, CheckCircle, Calendar, Percent, Wallet } from "lucide-react";
import MerchantVerificationPage from "@/components/checkout/InstallmentContent";
import Image from "next/image";
import { Product, ProductColor, Variant } from "../../types";
import { useTranslations } from "next-intl";

type InstallmentPlan = {
    id: string;
    name: string;
    months: number;
    Deposit: number;
    interest_rate: number;
    is_active: boolean;
};

type CustomInstallmentPlan = {
    name: string;
    months: number;
    deposit: number;
    interest_rate: number;
    fee: number;
};



type ProductInstallmentPlan = {
    id: string;
    product_id: string;
    installment_plan_id: string;
    is_active: boolean;
    products: Product;
    installment_plans: InstallmentPlan;
};

export default function InstallmentPage() {
    const searchParams = useSearchParams();
    const installmentId = searchParams.get("installmentId");
    const productId = searchParams.get("productId");
    const variantId = searchParams.get("variantId");
    const quantity = searchParams.get("quantity");
    const colorId = searchParams.get("color");
    const router = useRouter();
    const t = useTranslations("verification")
    const [loading, setLoading] = useState(true);
    const [loadingAuth, setLoadingAuth] = useState(true);
    const [user, setUser] = useState<any>(null);
    const [installmentData, setInstallmentData] = useState<ProductInstallmentPlan | null>(null);
    const [customPlans, setCustomPlans] = useState<CustomInstallmentPlan[]>([]);
    const [product, setProduct] = useState<Product | null>(null);
    const [variant, setVariant] = useState<Variant | null>(null);
    const [color, setColor] = useState<ProductColor | null>(null);
    const [hasInstallments, setHasInstallments] = useState(false);

    const getUser = async () => {
        try {
            setLoadingAuth(true);
            const { data, error } = await supabase.auth.getUser();
            if (error) throw error;
            setUser(data.user);
        } catch (error) {
            console.error("Auth error:", error);
            toast.error("Please login to continue");
            router.push("/log-in");
        } finally {
            setLoadingAuth(false);
        }
    };

    // Load installment data
    const loadInstallmentData = async () => {
        if (!productId) return;

        setLoading(true);
        try {
            if (installmentId) {
                const { data, error } = await supabase
                    .from("product_installment_plans")
                    .select(`
                    *,
                    products(*),
                    installment_plans(*)
                `)
                    .eq("product_id", productId)
                    .eq("installment_plan_id", installmentId)
                    .maybeSingle();

                if (error) {
                    console.error("Supabase error:", error);
                    toast.error("Failed to load installment data");
                    return;
                }

                if (!data) {
                    console.error("No data found:", { productId, installmentId });
                    toast.error("Installment plan not found");
                    return;
                }

                const [variantRes, colorRes] = await Promise.all([
                    variantId
                        ? supabase.from("variants").select("*").eq("id", variantId).maybeSingle()
                        : Promise.resolve({ data: null }),
                    colorId
                        ? supabase.from("product_colors").select("*").eq("id", colorId).maybeSingle()
                        : Promise.resolve({ data: null }),
                ]);

                setProduct(data.products ?? null);
                setVariant(variantRes.data ?? null);
                setColor(colorRes.data ?? null);
                setInstallmentData(data);
                setHasInstallments(true);

            } else {
                const { data, error } = await supabase
                    .from("product_installment_plans")
                    .select(`
                    *,
                    products(*),
                    installment_plans(*)
                `)
                    .eq("product_id", productId);

                if (error) {
                    console.error("Supabase error:", error);
                    toast.error("Failed to load installment plans");
                    return;
                }

                if (!data || data.length === 0) {
                    console.error("No installment plans found for productId:", productId);
                    return;
                }

                const activePlans = data.filter(
                    (item) => item.installment_plans?.is_active === true
                );

                if (activePlans.length === 0) {
                    console.error("No active installment plans for productId:", productId);
                    return;
                }

                const first = activePlans[0];

                const [variantRes, colorRes] = await Promise.all([
                    variantId
                        ? supabase.from("variants").select("*").eq("id", variantId).maybeSingle()
                        : Promise.resolve({ data: null }),
                    colorId
                        ? supabase.from("product_colors").select("*").eq("id", colorId).maybeSingle()
                        : Promise.resolve({ data: null }),
                ]);

                setProduct(first.products ?? null);
                setVariant(variantRes.data ?? null);
                setColor(colorRes.data ?? null);
                setInstallmentData(first);
                setHasInstallments(true);

             
            };
        } catch (error) {
            console.error("Unexpected error:", error);
            toast.error(`Failed to load installment data: ${error}`);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        getUser();
    }, []);

    useEffect(() => {
        if (user && productId) {
            loadInstallmentData();
        }
    }, [user, productId, installmentId]);

    // Check if we have any installment options
    const hasAnyInstallments = hasInstallments || customPlans.length > 0 || (installmentData?.installment_plans?.is_active);

    // If no product ID or installment ID
    if (!productId) {
        return (
            <NoInstallmentUI
                title={t("noProductSelectedTitle")}
                message={t("noProductSelectedMessage")}
                showBackToShop={true}
            />
        );
    }

    // If loading
    if (loadingAuth || loading) {
        return (
            <div className="min-h-[60vh] flex items-center justify-center">
                <div className="text-center">
                    <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                    <p className="text-foreground/60">{t("loading")}</p>
                </div>
            </div>
        );
    }

    // If no installments available
    if (!hasAnyInstallments || !product?.installment_activate) {
        return (
            <NoInstallmentUI
                title={t("noInstallmentsTitle")}
                message={t("noInstallmentsMessage")}
                showBackToShop={true}
                showRefresh={true}
            />
        );
    }

    // If there are custom plans but no regular installmentId selected
    if (customPlans.length > 0 && !installmentId) {
        return (
            <CustomPlanSelector
                product={product}
                customPlans={customPlans}
                onSelectPlan={(plan) => {
                    // Navigate with selected custom plan
                    router.push(`/checkout/success?productId=${productId}&variantId=${variantId}&colorId=${colorId}&customPlan=${encodeURIComponent(JSON.stringify(plan))}`);
                }}
            />
        );
    }

    // Show the verification page (existing flow)
    return (
        <div>
            <MerchantVerificationPage
                color={color}
                varient={variant}
                quantity={quantity ? parseInt(quantity) : 1}
                productData={product}
                installmentData={installmentData}
                customPlans={customPlans}
            />
        </div>
    );
}

// Component: No Installment UI
function NoInstallmentUI({
    title,
    message,
    showBackToShop = true,
    showRefresh = false,
}: {
    title: string;
    message: string;
    showBackToShop?: boolean;
    showRefresh?: boolean;
}) {
    const router = useRouter();
    const t = useTranslations("verification");
    return (
        <div className="min-h-[60vh] flex items-center justify-center px-4">
            <div className="max-w-md w-full text-center">
                {/* Icon Circle */}
                <div className="w-20 h-20 bg-amber-50 rounded-full flex items-center justify-center mx-auto mb-6">
                    <ShoppingBag className="w-10 h-10 text-amber-500" />
                </div>

                {/* Title */}
                <h2 className="text-2xl font-bold text-foreground mb-3">{title}</h2>

                {/* Message */}
                <p className="text-foreground/60 mb-6">{message}</p>

                {/* Info Card */}
                <div className="bg-primary/5 rounded-xl p-4 mb-8 text-left">
                    <div className="flex items-start gap-3">
                        <AlertCircle className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
                        <div>
                            <p className="text-sm font-semibold text-primary mb-1">
                                {t("whyThisHappening")}
                            </p>
                            <ul className="text-xs text-foreground/60 space-y-1">
                                <li>{t("reasonsList.noInstallmentSupport")}</li>
                                <li>{t("reasonsList.noActivePlans")}</li>
                                <li>{t("reasonsList.needVerification")}</li>
                                <li>{t("reasonsList.contactSupport")}</li>
                            </ul>
                        </div>
                    </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-col sm:flex-row gap-3 justify-center">
                    {showBackToShop && (
                        <Button
                            onClick={() => router.push("/shop")}
                            className="gap-2 bg-primary hover:bg-primary/90"
                        >
                            <Home className="w-4 h-4" />
                            Back to Shop
                        </Button>
                    )}
                    {showRefresh && (
                        <Button
                            variant="outline"
                            onClick={() => window.location.reload()}
                            className="gap-2"
                        >
                            <RefreshCw className="w-4 h-4" />
                            Refresh
                        </Button>
                    )}
                </div>

                {/* Contact Support Link */}
                <p className="text-xs text-foreground/40 mt-6">
                    Need help?{" "}
                    <button
                        onClick={() => router.push("/contact")}
                        className="text-primary hover:underline"
                    >
                        Contact Support
                    </button>
                </p>
            </div>
        </div>
    );
}

// Component: Custom Plan Selector
function CustomPlanSelector({
    product,
    customPlans,
    onSelectPlan
}: {
    product: Product | null;
    customPlans: CustomInstallmentPlan[];
    onSelectPlan: (plan: CustomInstallmentPlan) => void;
}) {
    const [selectedPlan, setSelectedPlan] = useState<CustomInstallmentPlan | null>(null);

    const calculateMonthlyPayment = (plan: CustomInstallmentPlan, price: number) => {
        const depositAmount = (price * plan.deposit) / 100;
        const remaining = price - depositAmount;
        const interestAmount = (remaining * plan.interest_rate) / 100;
        const totalWithInterest = remaining + interestAmount;
        const monthly = totalWithInterest / plan.months;
        return {
            deposit: depositAmount,
            monthly: monthly,
            totalInterest: interestAmount,
            total: totalWithInterest + depositAmount
        };
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-primary/5 via-background to-background pt-24 pb-16">
            <div className="max-w-4xl mx-auto px-4 md:px-8">
                {/* Header */}
                <div className="text-center mb-12">
                    <h1 className="text-3xl md:text-4xl font-black text-primary tracking-tight">
                        Choose Your Payment Plan
                    </h1>
                    <p className="text-foreground/60 mt-3">
                        Select a custom installment plan for {product?.name}
                    </p>
                    <p className="text-2xl font-bold text-primary mt-2">
                        {product?.price?.toLocaleString()} AED
                    </p>
                </div>

                {/* Custom Plans Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
                    {customPlans.map((plan, idx) => {
                        const calculations = calculateMonthlyPayment(plan, product?.price || 0);
                        const isSelected = selectedPlan === plan;

                        return (
                            <div
                                key={idx}
                                onClick={() => setSelectedPlan(plan)}
                                className={`cursor-pointer rounded-2xl border-2 p-6 transition-all duration-300 ${isSelected
                                    ? "border-primary bg-primary/5 shadow-lg"
                                    : "border-primary/20 hover:border-primary/40 hover:shadow-md"
                                    }`}
                            >
                                <div>
                                    <Image
                                        src={product?.main_image ?? "/placeholder.png"}
                                        fill
                                        alt="sf"
                                    />
                                </div>
                                <div>
                                    <div className="flex items-center justify-between mb-4">
                                        <h3 className="text-xl font-bold text-primary">{plan.name}</h3>
                                        {isSelected && <CheckCircle className="w-6 h-6 text-green-500" />}
                                    </div>

                                    <div className="space-y-3">
                                        <div className="flex items-center justify-between">
                                            <span className="text-sm text-foreground/60 flex items-center gap-1">
                                                <Calendar className="w-4 h-4" />
                                                Duration
                                            </span>
                                            <span className="font-semibold">{plan.months} months</span>
                                        </div>

                                        <div className="flex items-center justify-between">
                                            <span className="text-sm text-foreground/60 flex items-center gap-1">
                                                <Wallet className="w-4 h-4" />
                                                Down Payment
                                            </span>
                                            <span className="font-semibold">{plan.deposit}% ({calculations.deposit.toFixed(2)} AED)</span>
                                        </div>

                                        <div className="flex items-center justify-between">
                                            <span className="text-sm text-foreground/60 flex items-center gap-1">
                                                <Percent className="w-4 h-4" />
                                                Interest Rate
                                            </span>
                                            <span className="font-semibold">{plan.interest_rate}%</span>
                                        </div>

                                        <div className="border-t pt-3 mt-2">
                                            <div className="flex items-center justify-between">
                                                <span className="text-sm font-semibold">Monthly Payment</span>
                                                <span className="text-lg font-bold text-primary">{calculations.monthly.toFixed(2)} AED</span>
                                            </div>
                                            <p className="text-xs text-foreground/40 mt-1">
                                                Total: {calculations.total.toFixed(2)} AED
                                            </p>
                                        </div>
                                    </div>
                                </div>

                            </div>
                        );
                    })}
                </div>

                {/* Action Buttons */}
                <div className="flex gap-4 justify-center">
                    <Button variant="outline" onClick={() => window.history.back()} className="gap-2">
                        Back to Product
                    </Button>
                    <Button
                        onClick={() => selectedPlan && onSelectPlan(selectedPlan)}
                        disabled={!selectedPlan}
                        className="gap-2 bg-primary hover:bg-primary/90"
                    >
                        <CreditCard className="w-4 h-4" />
                        Continue with {selectedPlan?.name}
                    </Button>
                </div>
            </div>
        </div>
    );
}