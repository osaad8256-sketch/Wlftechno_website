"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { supabase } from "@/app/[locale]/supabase-client";
import { motion } from "framer-motion";
import {
    User,
    Mail,
    Phone,
    MapPin,
    CreditCard,
    Save,
    Loader2,
    Camera,
    Lock,
    LogOut,
    Eye,
    EyeOff,
    CheckCircle,
    XCircle,
    Shield,
    Calendar,
    PenSquare
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import Image from "next/image";

interface UserProfile {
    id: string;
    email: string;
    username: string | null;
    full_name: string | null;
    phone: string | null;
    city: string | null;
    country_name: string | null;
    user_image_url: string | null;
    created_at: string;
}

export default function ProfilePage() {
    const router = useRouter();
    const locale = useLocale();
    const t = useTranslations("profile");
    
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [profile, setProfile] = useState<UserProfile | null>(null);
    const [formData, setFormData] = useState({
        username: "",
        full_name: "",
        phone: "",
        city: "",
        country_name: "",
    });
    
    // Password change states
    const [showPasswordForm, setShowPasswordForm] = useState(false);
    const [oldPassword, setOldPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [showOldPassword, setShowOldPassword] = useState(false);
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [changingPassword, setChangingPassword] = useState(false);
    
    // Avatar upload states
    const [uploadingAvatar, setUploadingAvatar] = useState(false);

    useEffect(() => {
        fetchProfile();
    }, []);

    const fetchProfile = async () => {
        setLoading(true);
        try {
            const { data: { user }, error: userError } = await supabase.auth.getUser();
            
            if (userError || !user) {
                toast.error(t("notLoggedIn"));
                router.push("/login");
                return;
            }

            // Get user profile from users table
            const { data: userData, error: profileError } = await supabase
                .from("users")
                .select("*")
                .eq("id", user.id)
                .single();

            if (profileError && profileError.code !== "PGRST116") {
                console.error("Error fetching profile:", profileError);
            }

            setProfile({
                id: user.id,
                email: user.email || "",
                username: userData?.username || user.user_metadata?.username || null,
                full_name: userData?.full_name || user.user_metadata?.full_name || null,
                phone: userData?.phone || null,
                city: userData?.city || null,
                country_name: userData?.country_name || null,
                user_image_url: userData?.user_image_url || user.user_metadata?.avatar_url || null,
                created_at: user.created_at || new Date().toISOString(),
            });

            setFormData({
                username: userData?.username || user.user_metadata?.username || "",
                full_name: userData?.full_name || user.user_metadata?.full_name || "",
                phone: userData?.phone || "",
                city: userData?.city || "",
                country_name: userData?.country_name || "",
            });

        } catch (error) {
            console.error("Error fetching profile:", error);
            toast.error(t("failedToLoad"));
        } finally {
            setLoading(false);
        }
    };

    const handleUpdateProfile = async () => {
        if (!profile) return;
        
        setSaving(true);
        try {
            // Update users table
            const { error: updateError } = await supabase
                .from("users")
                .update({
                    username: formData.username,
                    full_name: formData.full_name,
                    phone: formData.phone,
                    city: formData.city,
                    country_name: formData.country_name,
                    updated_at: new Date().toISOString(),
                })
                .eq("id", profile.id);

            if (updateError) throw updateError;

            // Update auth user metadata
            const { error: metadataError } = await supabase.auth.updateUser({
                data: {
                    username: formData.username,
                    full_name: formData.full_name,
                }
            });

            if (metadataError) throw metadataError;

            setProfile(prev => prev ? {
                ...prev,
                username: formData.username,
                full_name: formData.full_name,
                phone: formData.phone,
                city: formData.city,
                country_name: formData.country_name,
            } : null);

            toast.success(t("profileUpdated"));

        } catch (error: any) {
            console.error("Error updating profile:", error);
            toast.error(error.message || t("updateFailed"));
        } finally {
            setSaving(false);
        }
    };

    const handleChangePassword = async () => {
        if (!newPassword || !oldPassword) {
            toast.error(t("fillAllFields"));
            return;
        }

        if (newPassword !== confirmPassword) {
            toast.error(t("passwordsDoNotMatch"));
            return;
        }

        if (newPassword.length < 6) {
            toast.error(t("passwordTooShort"));
            return;
        }

        setChangingPassword(true);
        try {
            const { error } = await supabase.auth.updateUser({
                password: newPassword
            });

            if (error) throw error;

            toast.success(t("passwordChanged"));
            setOldPassword("");
            setNewPassword("");
            setConfirmPassword("");
            setShowPasswordForm(false);

        } catch (error: any) {
            console.error("Error changing password:", error);
            toast.error(error.message || t("passwordChangeFailed"));
        } finally {
            setChangingPassword(false);
        }
    };

    const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !profile) return;

        // Validate file type
        if (!file.type.startsWith("image/")) {
            toast.error(t("invalidImageType"));
            return;
        }

        // Validate file size (max 2MB)
        if (file.size > 2 * 1024 * 1024) {
            toast.error(t("imageTooLarge"));
            return;
        }

        setUploadingAvatar(true);
        try {
            const fileExt = file.name.split(".").pop();
            const fileName = `${profile.id}-${Date.now()}.${fileExt}`;
            const filePath = `avatars/${fileName}`;

            // Upload image to storage
            const { error: uploadError } = await supabase.storage
                .from("avatars")
                .upload(filePath, file);

            if (uploadError) throw uploadError;

            // Get public URL
            const { data: { publicUrl } } = supabase.storage
                .from("avatars")
                .getPublicUrl(filePath);

            // Update profile with new avatar URL
            const { error: updateError } = await supabase
                .from("users")
                .update({
                    user_image_url: publicUrl,
                    updated_at: new Date().toISOString(),
                })
                .eq("id", profile.id);

            if (updateError) throw updateError;

            // Update auth user metadata
            await supabase.auth.updateUser({
                data: { avatar_url: publicUrl }
            });

            setProfile(prev => prev ? { ...prev, user_image_url: publicUrl } : null);
            toast.success(t("avatarUpdated"));

        } catch (error: any) {
            console.error("Error uploading avatar:", error);
            toast.error(error.message || t("avatarUploadFailed"));
        } finally {
            setUploadingAvatar(false);
        }
    };

    const handleLogout = async () => {
        try {
            await supabase.auth.signOut();
            router.push("/");
            toast.success(t("loggedOut"));
        } catch (error) {
            console.error("Error logging out:", error);
            toast.error(t("logoutFailed"));
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gray-50">
                <div className="text-center space-y-4">
                    <Loader2 className="w-12 h-12 animate-spin text-primary mx-auto" />
                    <p className="text-sm text-gray-500">{t("loading")}</p>
                </div>
            </div>
        );
    }

    if (!profile) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gray-50">
                <Card className="max-w-md w-full mx-4 text-center p-8">
                    <XCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
                    <h2 className="text-xl font-bold text-gray-800 mb-2">{t("notFound")}</h2>
                    <p className="text-gray-500 mb-6">{t("notFoundDesc")}</p>
                    <Button onClick={() => router.push("/")} className="w-full">
                        {t("backToHome")}
                    </Button>
                </Card>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gray-50 py-12 px-4">
            <div className="max-w-4xl mx-auto">
                {/* Header */}
                <div className="text-center mb-8">
                    <h1 className="text-3xl md:text-4xl font-black text-primary tracking-tight">
                        {t("title")}
                    </h1>
                    <p className="text-gray-500 mt-2">{t("subtitle")}</p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Sidebar */}
                    <div className="lg:col-span-1">
                        <Card className="border-none shadow-lg rounded-2xl overflow-hidden">
                            <CardContent className="p-6 text-center">
                                {/* Avatar */}
                                <div className="relative w-32 h-32 mx-auto mb-4">
                                    <div className="w-32 h-32 rounded-full overflow-hidden bg-gray-100 border-4 border-primary/20">
                                        {profile.user_image_url ? (
                                            <Image
                                                src={profile.user_image_url}
                                                alt={profile.username || "User"}
                                                width={128}
                                                height={128}
                                                className="w-full h-full object-cover"
                                            />
                                        ) : (
                                            <div className="w-full h-full flex items-center justify-center bg-primary/10">
                                                <User className="w-12 h-12 text-primary" />
                                            </div>
                                        )}
                                    </div>
                                    <label
                                        htmlFor="avatar-upload"
                                        className="absolute bottom-0 right-0 p-2 bg-primary text-white rounded-full cursor-pointer shadow-lg hover:bg-primary/90 transition-colors"
                                    >
                                        {uploadingAvatar ? (
                                            <Loader2 className="w-4 h-4 animate-spin" />
                                        ) : (
                                            <Camera className="w-4 h-4" />
                                        )}
                                        <input
                                            id="avatar-upload"
                                            type="file"
                                            accept="image/*"
                                            className="hidden"
                                            onChange={handleAvatarUpload}
                                            disabled={uploadingAvatar}
                                        />
                                    </label>
                                </div>

                                <h2 className="text-xl font-black text-gray-800">
                                    {profile.full_name || profile.username || profile.email.split("@")[0]}
                                </h2>
                                <p className="text-sm text-gray-500 mt-1">{profile.email}</p>

                                <Separator className="my-4" />

                                <div className="space-y-2 text-left">
                                    <div className="flex items-center gap-2 text-sm text-gray-600">
                                        <Calendar className="w-4 h-4 text-primary" />
                                        <span>{t("memberSince")}: {new Date(profile.created_at).toLocaleDateString(locale)}</span>
                                    </div>
                                    {profile.city && (
                                        <div className="flex items-center gap-2 text-sm text-gray-600">
                                            <MapPin className="w-4 h-4 text-primary" />
                                            <span>{profile.city}{profile.country_name ? `, ${profile.country_name}` : ""}</span>
                                        </div>
                                    )}
                                </div>

                                <Separator className="my-4" />

                                <Button
                                    variant="outline"
                                    onClick={handleLogout}
                                    className="w-full gap-2 text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700"
                                >
                                    <LogOut className="w-4 h-4" />
                                    {t("logout")}
                                </Button>
                            </CardContent>
                        </Card>
                    </div>

                    {/* Main Content */}
                    <div className="lg:col-span-2 space-y-6">
                        {/* Profile Information */}
                        <Card className="border-none shadow-lg rounded-2xl">
                            <CardContent className="p-6">
                                <div className="flex items-center gap-2 mb-6">
                                    <User className="w-5 h-5 text-primary" />
                                    <h3 className="text-lg font-black text-gray-800">{t("personalInfo")}</h3>
                                </div>

                                <div className="space-y-4">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <Label className="text-sm font-semibold text-gray-700">{t("fullName")}</Label>
                                            <Input
                                                value={formData.full_name || ""}
                                                onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                                                placeholder={t("fullNamePlaceholder")}
                                                className="rounded-xl border-gray-200 focus:border-primary/40"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label className="text-sm font-semibold text-gray-700">{t("username")}</Label>
                                            <Input
                                                value={formData.username || ""}
                                                onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                                                placeholder={t("usernamePlaceholder")}
                                                className="rounded-xl border-gray-200 focus:border-primary/40"
                                            />
                                        </div>
                                    </div>

                                    <div className="space-y-2">
                                        <Label className="text-sm font-semibold text-gray-700">{t("email")}</Label>
                                        <Input
                                            value={profile.email}
                                            disabled
                                            className="rounded-xl bg-gray-100 border-gray-200 cursor-not-allowed"
                                        />
                                        <p className="text-xs text-gray-400">{t("emailCannotChange")}</p>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <Label className="text-sm font-semibold text-gray-700">{t("phone")}</Label>
                                            <Input
                                                value={formData.phone || ""}
                                                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                                                placeholder={t("phonePlaceholder")}
                                                className="rounded-xl border-gray-200 focus:border-primary/40"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label className="text-sm font-semibold text-gray-700">{t("city")}</Label>
                                            <Input
                                                value={formData.city || ""}
                                                onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                                                placeholder={t("cityPlaceholder")}
                                                className="rounded-xl border-gray-200 focus:border-primary/40"
                                            />
                                        </div>
                                    </div>

                                    <div className="space-y-2">
                                        <Label className="text-sm font-semibold text-gray-700">{t("country")}</Label>
                                        <Input
                                            value={formData.country_name || ""}
                                            onChange={(e) => setFormData({ ...formData, country_name: e.target.value })}
                                            placeholder={t("countryPlaceholder")}
                                            className="rounded-xl border-gray-200 focus:border-primary/40"
                                        />
                                    </div>

                                    <Button
                                        onClick={handleUpdateProfile}
                                        disabled={saving}
                                        className="w-full md:w-auto gap-2 bg-primary text-white rounded-xl font-semibold"
                                    >
                                        {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                                        {t("saveChanges")}
                                    </Button>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Change Password */}
                        <Card className="border-none shadow-lg rounded-2xl">
                            <CardContent className="p-6">
                                <div className="flex items-center justify-between mb-6">
                                    <div className="flex items-center gap-2">
                                        <Lock className="w-5 h-5 text-primary" />
                                        <h3 className="text-lg font-black text-gray-800">{t("security")}</h3>
                                    </div>
                                    {!showPasswordForm && (
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => setShowPasswordForm(true)}
                                            className="gap-2 rounded-xl"
                                        >
                                            <PenSquare className="w-4 h-4" />
                                            {t("changePassword")}
                                        </Button>
                                    )}
                                </div>

                                {showPasswordForm ? (
                                    <div className="space-y-4">
                                        <div className="space-y-2">
                                            <Label className="text-sm font-semibold text-gray-700">{t("currentPassword")}</Label>
                                            <div className="relative">
                                                <Input
                                                    type={showOldPassword ? "text" : "password"}
                                                    value={oldPassword}
                                                    onChange={(e) => setOldPassword(e.target.value)}
                                                    placeholder="••••••••"
                                                    className="rounded-xl border-gray-200 pr-10"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => setShowOldPassword(!showOldPassword)}
                                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500"
                                                >
                                                    {showOldPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                                </button>
                                            </div>
                                        </div>

                                        <div className="space-y-2">
                                            <Label className="text-sm font-semibold text-gray-700">{t("newPassword")}</Label>
                                            <div className="relative">
                                                <Input
                                                    type={showNewPassword ? "text" : "password"}
                                                    value={newPassword}
                                                    onChange={(e) => setNewPassword(e.target.value)}
                                                    placeholder="••••••••"
                                                    className="rounded-xl border-gray-200 pr-10"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => setShowNewPassword(!showNewPassword)}
                                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500"
                                                >
                                                    {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                                </button>
                                            </div>
                                            <p className="text-xs text-gray-400">{t("passwordHint")}</p>
                                        </div>

                                        <div className="space-y-2">
                                            <Label className="text-sm font-semibold text-gray-700">{t("confirmPassword")}</Label>
                                            <Input
                                                type="password"
                                                value={confirmPassword}
                                                onChange={(e) => setConfirmPassword(e.target.value)}
                                                placeholder="••••••••"
                                                className="rounded-xl border-gray-200"
                                            />
                                        </div>

                                        <div className="flex gap-3">
                                            <Button
                                                onClick={handleChangePassword}
                                                disabled={changingPassword}
                                                className="gap-2 bg-primary text-white rounded-xl"
                                            >
                                                {changingPassword ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                                                {t("updatePassword")}
                                            </Button>
                                            <Button
                                                variant="outline"
                                                onClick={() => {
                                                    setShowPasswordForm(false);
                                                    setOldPassword("");
                                                    setNewPassword("");
                                                    setConfirmPassword("");
                                                }}
                                                className="rounded-xl"
                                            >
                                                {t("cancel")}
                                            </Button>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-xl">
                                        <Shield className="w-8 h-8 text-primary/60" />
                                        <div>
                                            <p className="text-sm font-semibold text-gray-700">{t("passwordProtected")}</p>
                                            <p className="text-xs text-gray-500">{t("passwordProtectedDesc")}</p>
                                        </div>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </div>
        </div>
    );
}