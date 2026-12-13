"use client";

import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import {
    Trophy,
    ArrowRight,
    CheckCircle2,
    Loader2,
    X,
    MapPin,
    Phone,
    User,
    Building2,
    Flag,
    Home,
    Save,
    Plus,
    Check,
    Trash2
} from "lucide-react";
import {
    Dialog,
    DialogContent,
    DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/app/[locale]/supabase-client";
import { toast } from "sonner";
import { useTranslations, useLocale } from "next-intl";
import { formatAed } from "@/lib/pricing";
import { Badge } from "../ui/badge";
import { countries } from "countries-list";
import { PhoneInput } from 'react-international-phone';
import 'react-international-phone/style.css';
import { cn } from "@/lib/utils";
import { Card, CardContent } from "../ui/card";
import { Separator } from "../ui/separator";

interface WinnerDialogProps {
    isOpen: boolean;
    onClose: (isOrdered?: boolean) => void;
    winnerAmount: number;
    productName: string;
    productImage: string;
    productId: string;
    roomId: string;
    roomProductId: string;
    userId: string;
    bidId: string;
}

interface UserAddress {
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
}

type AddressFormState = Omit<UserAddress, "id" | "user_id">;

export function WinnerDialog({
    isOpen,
    onClose,
    winnerAmount,
    productName,
    productImage,
    productId,
    roomId,
    roomProductId,
    userId,
    bidId,
}: WinnerDialogProps) {
    const t = useTranslations("auctionWinner");
    const locale = useLocale();
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isSuccess, setIsSuccess] = useState(false);
    const [existingAddresses, setExistingAddresses] = useState<UserAddress[]>([]);
    const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
    const [showAddressForm, setShowAddressForm] = useState(false);
    const [editingAddress, setEditingAddress] = useState<UserAddress | null>(null);
    const [savingAddress, setSavingAddress] = useState(false);
    const [deletingAddressId, setDeletingAddressId] = useState<string | null>(null);

    const [addressForm, setAddressForm] = useState<AddressFormState>({
        label: "Home",
        address_line_1: "",
        address_line_2: "",
        city: "",
        state: "",
        country: "AE",
        phone: "",
        another_phone: "",
        area: "",
        street: "",
        building: "",
        notes: "",
    });

    const countriesArray = Object.entries(countries)
        .map(([code, c]) => ({ code, name: c.name }))
        .sort((a, b) => a.name.localeCompare(b.name));

    // Fetch existing addresses when dialog opens
    useEffect(() => {
        if (isOpen && userId) {
            fetchExistingAddresses();
        }
    }, [isOpen, userId]);

    const fetchExistingAddresses = async () => {
        try {
            const { data, error } = await supabase
                .from("user_addresses")
                .select("*")
                .eq("user_id", userId)
                .order("created_at", { ascending: false });

            if (error) throw error;
            setExistingAddresses(data || []);
        } catch (error) {
            console.error("Error fetching addresses:", error);
        }
    };

    const handleSelectAddress = (addressId: string) => {
        setSelectedAddressId(addressId);
    };

    const handleDeleteAddress = async (addressId: string, e: React.MouseEvent) => {
        e.stopPropagation();
        
        if (!confirm(t("confirmDeleteAddress"))) return;
        
        setDeletingAddressId(addressId);
        try {
            const { error } = await supabase
                .from("user_addresses")
                .delete()
                .eq("id", addressId);

            if (error) throw error;
            
            toast.success(t("addressDeleted"));
            await fetchExistingAddresses();
            
            if (selectedAddressId === addressId) {
                setSelectedAddressId(null);
            }
        } catch (error) {
            console.error("Error deleting address:", error);
            toast.error(t("failedDeleteAddress"));
        } finally {
            setDeletingAddressId(null);
        }
    };

    const handleSaveAddress = async () => {
        if (!addressForm.address_line_1 || !addressForm.city || !addressForm.country || !addressForm.phone) {
            toast.error(t("fillRequiredFields"));
            return;
        }

        setSavingAddress(true);
        try {
            if (editingAddress) {
                const { error } = await supabase
                    .from("user_addresses")
                    .update({ ...addressForm, updated_at: new Date().toISOString() })
                    .eq("id", editingAddress.id);
                if (error) throw error;
                toast.success(t("addressUpdated"));
            } else {
                const { error } = await supabase
                    .from("user_addresses")
                    .insert({ ...addressForm, user_id: userId, created_at: new Date().toISOString() });
                if (error) throw error;
                toast.success(t("addressAdded"));
            }

            await fetchExistingAddresses();
            setShowAddressForm(false);
            setEditingAddress(null);
            setAddressForm({
                label: "Home",
                address_line_1: "",
                address_line_2: "",
                city: "",
                state: "",
                country: "AE",
                phone: "",
                another_phone: "",
                area: "",
                street: "",
                building: "",
                notes: "",
            });
        } catch (error) {
            console.error(error);
            toast.error(t("failedSaveAddress"));
        } finally {
            setSavingAddress(false);
        }
    };

    const handleEditAddress = (address: UserAddress, e: React.MouseEvent) => {
        e.stopPropagation();
        setEditingAddress(address);
        setAddressForm({
            label: address.label || "Home",
            address_line_1: address.address_line_1 || "",
            address_line_2: address.address_line_2 || "",
            city: address.city || "",
            state: address.state || "",
            country: address.country || "AE",
            phone: address.phone || "",
            another_phone: address.another_phone || "",
            area: address.area || "",
            street: address.street || "",
            building: address.building || "",
            notes: address.notes || "",
        });
        setShowAddressForm(true);
    };

    const validateForm = () => {
        if (!selectedAddressId && !showAddressForm) {
            toast.error(t("selectAddress"));
            return false;
        }
        if (showAddressForm && (!addressForm.address_line_1 || !addressForm.city || !addressForm.phone)) {
            toast.error(t("fillAddressFields"));
            return false;
        }
        return true;
    };

    const handleConfirm = async () => {
        if (!validateForm()) return;

        setIsSubmitting(true);
        try {
            let addressId = selectedAddressId;

            // Create new address if needed
            if (showAddressForm && !editingAddress) {
                const { data: addrData, error: addrError } = await supabase
                    .from("user_addresses")
                    .insert({
                        user_id: userId,
                        ...addressForm,
                        created_at: new Date().toISOString()
                    })
                    .select()
                    .single();

                if (addrError) throw addrError;
                addressId = addrData.id;
            }

            // Generate unique order number
            const orderNumber = `WIN-${Date.now()}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

            // Create Order
            const { data: orderData, error: orderError } = await supabase
                .from("orders")
                .insert({
                    user_id: userId,
                    total: winnerAmount,
                    subtotal: winnerAmount,
                    shipping_price: 0,
                    status: "processing",
                    payment_status: "paid",
                    payment_method: "auction_wallet",
                    type: "auction",
                    order_number: orderNumber,
                    address_id: addressId,
                    created_at: new Date().toISOString()
                })
                .select()
                .single();

            if (orderError) throw orderError;

            // Create Order Item
            const { error: itemError } = await supabase
                .from("order_items")
                .insert({
                    order_id: orderData.id,
                    product_id: productId,
                    name_snapshot: productName,
                    image_snapshot: productImage,
                    unit_price: winnerAmount,
                    quantity: 1,
                    source_type: "auction",
                    total_price: winnerAmount,
                    created_at: new Date().toISOString()
                });

            if (itemError) throw itemError;

            // Update rooms_products
            const { error: updateError } = await supabase
                .from("rooms_products")
                .update({
                    is_settled: true,
                    is_ordered: true,
                    updated_at: new Date().toISOString()
                })
                .eq("id", roomProductId);

            if (updateError) throw updateError;

            // Update winning bid
            await supabase
                .from("auction_bids")
                .update({
                    updated_at: new Date().toISOString()
                })
                .eq("id", bidId);

            setIsSuccess(true);
            toast.success(t("orderConfirmed"));

            setTimeout(() => {
                onClose(true);
            }, 2000);

        } catch (error: any) {
            console.error("Order creation error:", error);
            toast.error(error.message || t("orderFailed"));
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleLater = () => {
        onClose(false);
    };

    return (
        <Dialog open={isOpen} onOpenChange={(open) => {
            if (!open && !isSubmitting && !isSuccess) {
                handleLater();
            }
        }}>
            <DialogContent className="sm:max-w-[600px] max-h-[85vh] p-0 overflow-hidden border-none rounded-3xl bg-white shadow-2xl flex flex-col">
                <div className="flex flex-col h-full overflow-hidden">
                    {/* Header Section */}
                    <div className="relative p-8 bg-primary text-white overflow-hidden shrink-0">
                        <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full -mr-32 -mt-32 blur-3xl" />
                        
                        <button
                            onClick={handleLater}
                            className="absolute top-4 right-4 p-2 rounded-full bg-white/20 hover:bg-white/30 transition-colors z-20"
                        >
                            <X className="w-4 h-4" />
                        </button>

                        <div className="relative z-10 space-y-3">
                            <div className="flex items-center gap-3">
                                <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center">
                                    <Trophy className="w-6 h-6 text-white" />
                                </div>
                                <Badge className="bg-white/20 text-white border-none rounded-lg px-3 py-1 text-[10px] font-black uppercase tracking-widest">
                                    {t("victory")}
                                </Badge>
                            </div>
                            <DialogTitle className="text-3xl font-black tracking-tighter">
                                {t("youAreWinner")}
                            </DialogTitle>
                            <p className="text-white/80 text-sm font-medium max-w-[400px]">
                                {t("winnerSubtitle")}
                            </p>
                        </div>
                    </div>

                    <div className="flex-1 overflow-y-auto p-8 space-y-6">
                        {isSuccess ? (
                            <motion.div
                                initial={{ opacity: 0, scale: 0.9 }}
                                animate={{ opacity: 1, scale: 1 }}
                                className="flex flex-col items-center justify-center py-12 text-center space-y-6"
                            >
                                <div className="w-20 h-20 rounded-full bg-emerald-100 flex items-center justify-center">
                                    <CheckCircle2 className="w-10 h-10 text-emerald-600" />
                                </div>
                                <div className="space-y-2">
                                    <h3 className="text-2xl font-black tracking-tighter">{t("orderConfirmed")}</h3>
                                    <p className="text-gray-500 text-sm">{t("orderProcessing")}</p>
                                </div>
                            </motion.div>
                        ) : (
                            <>
                                {/* Product Summary */}
                                <div className="p-5 rounded-2xl bg-primary/5 border border-primary/20 flex items-center gap-5">
                                    <div className="w-20 h-20 rounded-xl overflow-hidden relative border border-primary/20 shrink-0 bg-white">
                                        <img src={productImage} alt={productName} className="w-full h-full object-cover" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-[10px] font-black uppercase tracking-[0.2em] text-primary/60 mb-1">{t("product")}</p>
                                        <h4 className="font-black text-lg tracking-tight truncate">{productName}</h4>
                                        <div className="flex items-center gap-2 mt-2">
                                            <Badge className="bg-primary text-white border-none rounded-lg px-3 py-1 text-sm font-black">
                                                {formatAed(winnerAmount, locale)}
                                            </Badge>
                                        </div>
                                    </div>
                                </div>

                                {/* Address Section */}
                                <div className="space-y-4">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <MapPin className="w-5 h-5 text-primary" />
                                            <h3 className="font-black text-base">{t("deliveryAddress")}</h3>
                                        </div>
                                        {!showAddressForm && (
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() => setShowAddressForm(true)}
                                                className="text-xs font-black rounded-xl border-primary/30 text-primary hover:bg-primary/5"
                                            >
                                                <Plus className="w-3 h-3 mr-1" />
                                                {t("addNewAddress")}
                                            </Button>
                                        )}
                                    </div>

                                    {/* Existing Addresses */}
                                    {!showAddressForm && existingAddresses.length > 0 && (
                                        <div className="grid grid-cols-1 gap-3">
                                            {existingAddresses.map((address) => (
                                                <div
                                                    key={address.id}
                                                    onClick={() => handleSelectAddress(address.id)}
                                                    className={cn(
                                                        "cursor-pointer rounded-xl border-2 p-4 transition-all",
                                                        selectedAddressId === address.id
                                                            ? "border-primary bg-primary/5 shadow-md"
                                                            : "border-gray-200 hover:border-primary/40 hover:bg-gray-50"
                                                    )}
                                                >
                                                    <div className="flex items-start justify-between">
                                                        <div className="flex-1">
                                                            <div className="flex items-center gap-2 mb-2">
                                                                <Badge className="bg-primary/10 text-primary border-none text-[10px] font-black rounded-full px-2 py-0.5">
                                                                    {address.label || "Home"}
                                                                </Badge>
                                                                {selectedAddressId === address.id && (
                                                                    <Check className="w-4 h-4 text-primary" />
                                                                )}
                                                            </div>
                                                            <p className="text-sm font-medium text-gray-800">{address.address_line_1}</p>
                                                            {address.address_line_2 && (
                                                                <p className="text-sm text-gray-500">{address.address_line_2}</p>
                                                            )}
                                                            <p className="text-sm text-gray-500">{address.city}, {address.country}</p>
                                                            <p className="text-sm text-gray-500 flex items-center gap-1 mt-1">
                                                                <Phone className="w-3 h-3" /> {address.phone}
                                                            </p>
                                                        </div>
                                                        <div className="flex gap-1">
                                                            <Button
                                                                variant="ghost"
                                                                size="icon"
                                                                className="h-8 w-8 rounded-full hover:bg-primary/10"
                                                                onClick={(e) => handleEditAddress(address, e)}
                                                            >
                                                                <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                                                                </svg>
                                                            </Button>
                                                            <Button
                                                                variant="ghost"
                                                                size="icon"
                                                                className="h-8 w-8 rounded-full hover:bg-red-100"
                                                                onClick={(e) => handleDeleteAddress(address.id, e)}
                                                                disabled={deletingAddressId === address.id}
                                                            >
                                                                {deletingAddressId === address.id ? (
                                                                    <Loader2 className="w-4 h-4 animate-spin text-red-500" />
                                                                ) : (
                                                                    <Trash2 className="w-4 h-4 text-red-500" />
                                                                )}
                                                            </Button>
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}

                                    {/* No Addresses Message */}
                                    {!showAddressForm && existingAddresses.length === 0 && (
                                        <div className="text-center py-10 bg-gray-50 rounded-xl border-2 border-dashed border-gray-200">
                                            <MapPin className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                                            <p className="text-sm text-gray-500">{t("noAddresses")}</p>
                                            <Button 
                                                variant="link" 
                                                size="sm" 
                                                onClick={() => setShowAddressForm(true)} 
                                                className="text-primary text-sm mt-1"
                                            >
                                                {t("addAddressNow")}
                                            </Button>
                                        </div>
                                    )}

                                    {/* Add/Edit Address Form */}
                                    {showAddressForm && (
                                        <Card className="border-primary/30 shadow-lg">
                                            <CardContent className="p-5 space-y-4">
                                                <div className="flex items-center justify-between">
                                                    <h4 className="font-black text-lg text-primary">
                                                        {editingAddress ? t("editAddress") : t("newAddress")}
                                                    </h4>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className="h-8 w-8 rounded-full hover:bg-gray-100"
                                                        onClick={() => {
                                                            setShowAddressForm(false);
                                                            setEditingAddress(null);
                                                        }}
                                                    >
                                                        <X className="w-4 h-4" />
                                                    </Button>
                                                </div>

                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                    <div className="space-y-2">
                                                        <Label className="text-xs font-black text-gray-700">{t("addressLabel")}</Label>
                                                        <Input
                                                            placeholder={t("addressLabelPlaceholder")}
                                                            value={addressForm.label || ""}
                                                            onChange={(e) => setAddressForm({ ...addressForm, label: e.target.value })}
                                                            className="h-11 rounded-xl border-gray-200 focus:border-primary/40"
                                                        />
                                                    </div>
                                                    <div className="space-y-2">
                                                        <Label className="text-xs font-black text-gray-700">{t("phoneNumber")} *</Label>
                                                        <PhoneInput
                                                            defaultCountry="ae"
                                                            value={addressForm.phone}
                                                            onChange={(phone) => setAddressForm({ ...addressForm, phone })}
                                                            inputClassName="!w-full !h-11 !rounded-xl !border-gray-200 focus:!border-primary/40"
                                                        />
                                                    </div>
                                                    <div className="space-y-2">
                                                        <Label className="text-xs font-black text-gray-700">{t("country")} *</Label>
                                                        <select
                                                            value={addressForm.country || "AE"}
                                                            onChange={(e) => setAddressForm({ ...addressForm, country: e.target.value })}
                                                            className="w-full h-11 rounded-xl border border-gray-200 px-3 text-sm focus:border-primary/40 focus:ring-1 focus:ring-primary/20 outline-none"
                                                        >
                                                            {countriesArray.map((c) => (
                                                                <option key={c.code} value={c.code}>{c.name}</option>
                                                            ))}
                                                        </select>
                                                    </div>
                                                    <div className="space-y-2">
                                                        <Label className="text-xs font-black text-gray-700">{t("city")} *</Label>
                                                        <Input
                                                            placeholder={t("cityPlaceholder")}
                                                            value={addressForm.city || ""}
                                                            onChange={(e) => setAddressForm({ ...addressForm, city: e.target.value })}
                                                            className="h-11 rounded-xl border-gray-200 focus:border-primary/40"
                                                        />
                                                    </div>
                                                    <div className="space-y-2">
                                                        <Label className="text-xs font-black text-gray-700">{t("area")}</Label>
                                                        <Input
                                                            placeholder={t("areaPlaceholder")}
                                                            value={addressForm.area || ""}
                                                            onChange={(e) => setAddressForm({ ...addressForm, area: e.target.value })}
                                                            className="h-11 rounded-xl border-gray-200 focus:border-primary/40"
                                                        />
                                                    </div>
                                                    <div className="space-y-2">
                                                        <Label className="text-xs font-black text-gray-700">{t("building")}</Label>
                                                        <Input
                                                            placeholder={t("buildingPlaceholder")}
                                                            value={addressForm.building || ""}
                                                            onChange={(e) => setAddressForm({ ...addressForm, building: e.target.value })}
                                                            className="h-11 rounded-xl border-gray-200 focus:border-primary/40"
                                                        />
                                                    </div>
                                                    <div className="space-y-2 md:col-span-2">
                                                        <Label className="text-xs font-black text-gray-700">{t("addressLine1")} *</Label>
                                                        <Textarea
                                                            placeholder={t("addressPlaceholder")}
                                                            value={addressForm.address_line_1 || ""}
                                                            onChange={(e) => setAddressForm({ ...addressForm, address_line_1: e.target.value })}
                                                            className="min-h-[80px] rounded-xl border-gray-200 focus:border-primary/40 resize-none"
                                                        />
                                                    </div>
                                                    <div className="space-y-2 md:col-span-2">
                                                        <Label className="text-xs font-black text-gray-700">{t("notes")}</Label>
                                                        <Textarea
                                                            placeholder={t("notesPlaceholder")}
                                                            value={addressForm.notes || ""}
                                                            onChange={(e) => setAddressForm({ ...addressForm, notes: e.target.value })}
                                                            className="min-h-[70px] rounded-xl border-gray-200 focus:border-primary/40 resize-none"
                                                        />
                                                    </div>
                                                </div>

                                                <div className="flex gap-3 pt-2">
                                                    <Button 
                                                        onClick={handleSaveAddress} 
                                                        disabled={savingAddress} 
                                                        className="flex-1 h-12 rounded-xl bg-primary text-white font-black text-sm hover:bg-primary/90"
                                                    >
                                                        {savingAddress ? <Loader2 className="w-4 h-4 animate-spin" /> : (editingAddress ? t("updateAddress") : t("saveAddress"))}
                                                        <Save className="w-4 h-4 ml-2" />
                                                    </Button>
                                                    <Button
                                                        variant="outline"
                                                        onClick={() => {
                                                            setShowAddressForm(false);
                                                            setEditingAddress(null);
                                                        }}
                                                        className="h-12 rounded-xl border-gray-300 text-gray-700 hover:bg-gray-100"
                                                    >
                                                        {t("cancel")}
                                                    </Button>
                                                </div>
                                            </CardContent>
                                        </Card>
                                    )}
                                </div>

                                <Separator className="bg-gray-100" />

                                {/* Order Summary */}
                                <div className="space-y-3">
                                    <h3 className="font-black text-lg text-primary">{t("orderSummary")}</h3>
                                    <div className="space-y-2">
                                        <div className="flex justify-between">
                                            <span className="text-gray-600">{t("productPrice")}</span>
                                            <span className="font-bold text-gray-800">{formatAed(winnerAmount, locale)}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-gray-600">{t("shipping")}</span>
                                            <span className="font-bold text-gray-800">{t("freeShipping")}</span>
                                        </div>
                                        <div className="pt-3 border-t border-gray-100">
                                            <div className="flex justify-between">
                                                <span className="font-black text-gray-800 text-base">{t("total")}</span>
                                                <span className="font-black text-primary text-xl">{formatAed(winnerAmount, locale)}</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex gap-3 pt-2">
                                    <Button
                                        onClick={handleLater}
                                        variant="outline"
                                        className="flex-1 h-12 rounded-xl font-black text-sm border-gray-300 text-gray-700 hover:bg-gray-100"
                                    >
                                        {t("maybeLater")}
                                    </Button>
                                    <Button
                                        onClick={handleConfirm}
                                        disabled={isSubmitting || (!selectedAddressId && !showAddressForm)}
                                        className="flex-1 h-12 rounded-xl bg-primary text-white font-black text-sm shadow-lg shadow-primary/20 hover:shadow-primary/30"
                                    >
                                        {isSubmitting ? (
                                            <Loader2 className="w-5 h-5 animate-spin" />
                                        ) : (
                                            <div className="flex items-center gap-2">
                                                {t("confirmOrder")}
                                                <ArrowRight className="w-4 h-4" />
                                            </div>
                                        )}
                                    </Button>
                                </div>
                            </>
                        )}
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}