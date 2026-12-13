// app/[locale]/auth/callback/page.tsx
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { CheckCircle, ArrowRight, User, Mail, Currency } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { supabase } from "@/app/[locale]/supabase-client";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Translate } from "@/components/Translate";

export default function AuthCallbackPage() {
    const router = useRouter();
    const tc = useTranslations("common");
    const [progress, setProgress] = useState(0);
    const [statusText, setStatusText] = useState("Initializing...");
    const [user, setUser] = useState<{ name: string; email: string; avatar?: string, id: string } | null>(null);
    const [loading, setLoading] = useState(true);

    const fetchUserDetails = async (userId: string, userName: string, userAvatar: string) => {
        try {
            setStatusText("Fetching location data...");
            setProgress(40);
            const data = await fetch("https://ipapi.co/json/");
            const res = await data.json();

            if (res) {
                setStatusText("Updating user profile...");
                setProgress(60);
                const { error: userError } = await supabase.from("users")
                    .upsert({
                        id: userId,
                        username: userName,
                        user_image_url: userAvatar,
                        ip: res.ip,
                        city: res.city,
                        country_name: res.country_name,
                        latitude: res.latitude,
                        longitude: res.longitude,
                        currency: res.currency_name,
                        languages: res.languages,
                    });

                if (userError) {
                    toast.error("Error updating user profile");
                    return;
                }

                setStatusText("Setting user role...");
                setProgress(80);
                const { error: roleError } = await supabase.from("user_roles")
                    .upsert({
                        user_id: userId,
                        role: "user"
                    }, {
                        onConflict: 'user_id'
                    });

                if (roleError) {
                    toast.error("Error setting user role");
                }

                setStatusText("Creating your wallet...");
                setProgress(90);
                const { error: walletError } = await supabase.from("wallets")
                    .upsert({
                        user_id: userId,
                        is_active: true,
                        updated_at: new Date().toISOString()
                    }, {
                        onConflict: 'user_id'
                    });

                if (walletError) {
                    console.error("Error creating wallet:", walletError);
                    toast.error("Error creating wallet");
                }

                setStatusText("Completing setup...");
                setProgress(100);
                setTimeout(() => {
                    router.push("/");
                }, 1000);
            }
        } catch (error) {
            console.error(error);
            setProgress(100);
            router.push("/");
        }
    };
    useEffect(() => {
        const getUser = async () => {
            setStatusText("Getting user session...");
            setProgress(20);
            const { data: { session } } = await supabase.auth.getSession();

            if (session?.user) {
                const userData = {
                    id: session.user.id,
                    name: session.user.user_metadata?.full_name || session.user.email?.split('@')[0] || "User",
                    email: session.user.email || "",
                    avatar: session.user.user_metadata?.avatar_url,
                };

                setUser(userData);

                await fetchUserDetails(userData.id, userData.name, userData.avatar);
            } else {
                setProgress(100);
                router.push("/");
            }
            setLoading(false);
        };

        getUser();
    }, [router]);

    const handleManualRedirect = () => {
        router.push("/");
    };

    const progressWidth = `${progress}%`;

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center ">
                <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
        );
    }

    return (
        <div className="min-h-screen flex flex-col ">
            {/* Main Content */}
            <main className="flex-grow flex items-center justify-center p-4 md:p-12">
                <div className="w-full">
                    {/* Success Card */}
                    <Card className="relative overflow-hidden -lowest/95 backdrop-blur-xl border-border shadow-xl w-full">
                        {/* Background Glow Effects */}
                        <div className="absolute -top-32 -left-32 w-64 h-64 bg-primary/20 rounded-full blur-[80px] pointer-events-none" />
                        <div className="absolute -bottom-32 -right-32 w-64 h-64 bg-primary/10 rounded-full blur-[80px] pointer-events-none" />

                        <CardContent className="p-4 md:p-12">
                            <div className="flex flex-col md:flex-row items-center gap-12">
                                {/* Left Side - Success Status */}
                                <div className="flex-1 flex flex-col items-start space-y-6">
                                    {/* Success Icon */}
                                    <motion.div
                                        initial={{ scale: 0 }}
                                        animate={{ scale: 1 }}
                                        transition={{ type: "spring", duration: 0.6 }}
                                        className="relative flex items-center justify-center w-20 h-20"
                                    >
                                        <div className="absolute inset-0 bg-primary/10 rounded-full blur-md" />
                                        <div className="relative w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center">
                                            <CheckCircle className="h-12 w-12 text-primary" strokeWidth={1.5} />
                                        </div>
                                    </motion.div>

                                    {/* Headlines */}
                                    <div className="space-y-2">
                                        <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-foreground">
                                            <Translate text="You're all set" />
                                        </h1>
                                        <p className="text-lg text-muted-foreground font-medium">
                                            <Translate text="Welcome back" />, {user?.name}
                                        </p>
                                    </div>
                                </div>

                                {/* Right Side - Identity & Redirect */}
                                <div className="flex-1 flex flex-col w-full space-y-6">
                                    {/* Identity Card */}
                                    <div className=" rounded-xl p-5 flex  flex-col lg:flex-row  w-fit  gap-4 border border-secondary transition-all duration-300 hover:shadow-md">
                                        <div className="w-14 h-14 rounded-full bg-primary/10 flex  items-center justify-center ring-2 ring-surface-container-lowest">
                                            {user?.avatar ? (
                                                <img
                                                    src={user.avatar}
                                                    alt={user.name}
                                                    className="w-full h-full rounded-full object-cover"
                                                />
                                            ) : (
                                                <User className="h-7 w-7 text-primary" />
                                            )}
                                        </div>
                                        <div className="flex flex-col">
                                            <span className="font-semibold text-foreground">{user?.name}</span>
                                            <div className="flex items-center gap-1 text-sm text-muted-foreground">
                                                <Mail className="h-3 w-3" />
                                                <span>{user?.email}</span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Redirect Progress */}
                                    <div className="flex flex-col space-y-3">
                                        <div className="flex justify-between items-center">
                                            <span className="text-sm text-muted-foreground">
                                                <Translate text={statusText} />
                                            </span>
                                        </div>
                                        <div className="w-full h-1.5 bg-surface-variant rounded-full overflow-hidden">
                                            <motion.div
                                                initial={{ width: 0 }}
                                                animate={{ width: progressWidth }}
                                                transition={{ duration: 0.5, ease: "easeInOut" }}
                                                className="h-full bg-gradient-to-r from-primary to-primary/60 rounded-full"
                                            />
                                        </div>
                                    </div>

                                    {/* Manual Redirect Button */}
                                    <Button
                                        onClick={handleManualRedirect}
                                        variant="default"
                                        className="w-full p-5 justify-between w-fit group hover:border-primary"
                                    >
                                        <span><Translate text="Not redirecting? Click here" /></span>
                                        <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
                                    </Button>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </main>

            {/* Footer */}

        </div>
    );
}