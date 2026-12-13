// app/[locale]/auth/page.tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { supabase } from "@/app/[locale]/supabase-client";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Eye, EyeOff, Mail, Lock, ArrowRight, User } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import {
    Tabs,
    TabsContent,
    TabsList,
    TabsTrigger,
} from "@/components/ui/tabs";

const loginSchema = z.object({
    email: z.string().email("Invalid email address"),
    password: z.string().min(8, "Password must be at least 8 characters"),
});

const signupSchema = z.object({
    name: z.string().min(2, "Name must be at least 2 characters"),
    email: z.string().email("Invalid email address"),
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string().min(8, "Please confirm your password"),
}).refine((data) => data.password === data.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
});

type LoginFormData = z.infer<typeof loginSchema>;
type SignupFormData = z.infer<typeof signupSchema>;

export default function AuthPage() {
    const router = useRouter();
    const tc = useTranslations("common");
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [activeTab, setActiveTab] = useState<"login" | "signup">("login");

    const loginForm = useForm<LoginFormData>({
        resolver: zodResolver(loginSchema),
        defaultValues: {
            email: "",
            password: "",
        },
    });

    const signupForm = useForm<SignupFormData>({
        resolver: zodResolver(signupSchema),
        defaultValues: {
            name: "",
            email: "",
            password: "",
            confirmPassword: "",
        },
    });

    const handleLogin = async (data: LoginFormData) => {
        setIsLoading(true);
        try {
            const { error } = await supabase.auth.signInWithPassword({
                email: data.email,
                password: data.password,
            });

            if (error) throw error;

            toast.success("Welcome back!");
            router.push("/");
            router.refresh();
        } catch (error: any) {
            toast.error(error.message || "Failed to sign in");
        } finally {
            setIsLoading(false);
        }
    };

    const handleSignup = async (data: SignupFormData) => {
        setIsLoading(true);
        try {
            const { error } = await supabase.auth.signUp({
                email: data.email,
                password: data.password,
                options: {
                    data: {
                        full_name: data.name,
                    },
                },
            });

            if (error) throw error;

            toast.success("Account created! Please check your email to verify.");
            loginForm.setValue("email", data.email);
            setActiveTab("login");
        } catch (error: any) {
            toast.error(error.message || "Failed to create account");
        } finally {
            setIsLoading(false);
        }
    };
  
    const handleGoogleLogin = async () => {
        const { error } = await supabase.auth.signInWithOAuth({
            provider: 'google',
           
        });
        if (error) {
            toast.error(error.message);
        }
    };
    return (
        <div className="flex min-h-screen ">
            {/* Left Side - Hero Image */}
            <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden ">
                <Image
                    src="https://qxzusbrlfmvxbcwxesqe.supabase.co/storage/v1/object/public/product_images_urls/subcategories/1775517442114.jpg"
                    alt="Modern sculptural lounge chair"
                    fill
                    className="object-cover"
                    priority
                />

                {/* Overlay */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent" />

                {/* Quote */}
                <div className="absolute bottom-8 left-8 right-8 p-6  backdrop-blur-md rounded-xl border border-white/10">
                    <h2 className="font-headline text-2xl font-bold text-white mb-2">
                        Curating Timelessness
                    </h2>
                    <p className="text-white/70 text-sm">
                        Experience a collection where precision engineering meets high-end editorial aesthetics.
                    </p>
                </div>
            </div>

            {/* Right Side - Auth Forms */}
            <div className="w-full lg:w-1/2 flex items-center justify-center px-6 py-12 sm:px-12">
                <div className="w-full max-w-md">
                    {/* Mobile Logo */}
                    <div className="lg:hidden flex flex-col items-center gap-3 mb-8">
                        <div className="w-12 h-12 bg-primary rounded-xl flex items-center justify-center shadow-lg shadow-primary/20">
                            <User className="h-6 w-6 text-on-primary" />
                        </div>
                        <span className="font-headline font-bold text-lg tracking-tighter">
                            The Architectural Merchant
                        </span>
                    </div>

                    <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "login" | "signup")} className="w-full">
                        <TabsList className="grid w-full grid-cols-2 mb-8 ">
                            <TabsTrigger value="login" className="text-base font-semibold data-[state=active]:bg-primary data-[state=active]:text-on-primary">
                                Sign In
                            </TabsTrigger>
                            <TabsTrigger value="signup" className="text-base font-semibold data-[state=active]:bg-primary data-[state=active]:text-on-primary">
                                Create Account
                            </TabsTrigger>
                        </TabsList>

                        <TabsContent value="login">
                            <Card className="border-border -lowest">
                                <CardHeader>
                                    <CardTitle className="text-2xl font-bold">Welcome back</CardTitle>
                                    <CardDescription className="text-muted-foreground">
                                        Access your curated collection and order history
                                    </CardDescription>
                                </CardHeader>
                                <CardContent>
                                    {/* Social Buttons */}
                                    <div className="grid grid-cols-1 gap-3 mb-6">
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={handleGoogleLogin}
                                            className="gap-2 border-secondary hover:bg-secondary/45"
                                        >
                                            <svg className="w-4 h-4" viewBox="0 0 24 24">
                                                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                                                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                                                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05" />
                                                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                                            </svg>
                                            <span className="text-sm font-semibold text-foreground">Google</span>
                                        </Button>
                                   
                                    </div>
                                    <div className="relative mb-6">
                                        <div className="absolute inset-0 flex items-center">
                                            <div className="w-full border-t border-border" />
                                        </div>
                                        <div className="relative flex justify-center text-xs">
                                            <span className="bg-background px-4 text-muted-foreground font-medium">
                                                Or continue with email
                                            </span>
                                        </div>
                                    </div>
                                    <form onSubmit={loginForm.handleSubmit(handleLogin)} className="space-y-4">
                                        <div className="space-y-2">
                                            <Label htmlFor="login-email" className="text-xs font-bold uppercase tracking-wider">
                                                Email Address
                                            </Label>
                                            <div className="relative">
                                                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                                <Input
                                                    id="login-email"
                                                    type="email"
                                                    placeholder="name@example.com"
                                                    className="pl-10 "
                                                    {...loginForm.register("email")}
                                                />
                                            </div>
                                            {loginForm.formState.errors.email && (
                                                <p className="text-xs text-red-500">{loginForm.formState.errors.email.message}</p>
                                            )}
                                        </div>

                                        <div className="space-y-2">
                                            <div className="flex justify-between items-center">
                                                <Label htmlFor="login-password" className="text-xs font-bold uppercase tracking-wider">
                                                    Password
                                                </Label>
                                                <a href="/forgot-password" className="text-xs text-primary hover:underline">
                                                    Forgot password?
                                                </a>
                                            </div>
                                            <div className="relative">
                                                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                                <Input
                                                    id="login-password"
                                                    type={showPassword ? "text" : "password"}
                                                    placeholder="••••••••"
                                                    className="pl-10 pr-10 "
                                                    {...loginForm.register("password")}
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => setShowPassword(!showPassword)}
                                                    className="absolute right-3 top-1/2 -translate-y-1/2"
                                                >
                                                    {showPassword ? (
                                                        <EyeOff className="h-4 w-4 text-muted-foreground" />
                                                    ) : (
                                                        <Eye className="h-4 w-4 text-muted-foreground" />
                                                    )}
                                                </button>
                                            </div>
                                            {loginForm.formState.errors.password && (
                                                <p className="text-xs text-red-500">{loginForm.formState.errors.password.message}</p>
                                            )}
                                        </div>

                                       

                                        <Button type="submit" disabled={isLoading} className="w-full h-12 bg-primary text-on-primary hover:bg-primary/90">
                                            {isLoading ? "Signing in..." : "Sign In"}
                                            <ArrowRight className="ml-2 h-4 w-4" />
                                        </Button>
                                    </form>
                                </CardContent>
                            </Card>
                        </TabsContent>

                        <TabsContent value="signup">
                            <Card className="border-border -lowest">
                                <CardHeader>
                                    <CardTitle className="text-2xl font-bold">Create an account</CardTitle>
                                    <CardDescription className="text-muted-foreground">
                                        Join our community of collectors
                                    </CardDescription>
                                </CardHeader>
                                <CardContent>
                                      <div className="grid grid-cols-1 gap-3 mb-6">
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={handleGoogleLogin}
                                            className="gap-2 border-secondary hover:bg-secondary/45"
                                        >
                                            <svg className="w-4 h-4" viewBox="0 0 24 24">
                                                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                                                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                                                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05" />
                                                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                                            </svg>
                                            <span className="text-sm font-semibold text-foreground">Google</span>
                                        </Button>
                                   
                                    </div>
                                    <div className="relative mb-6">
                                        <div className="absolute inset-0 flex items-center">
                                            <div className="w-full border-t border-border" />
                                        </div>
                                        <div className="relative flex justify-center text-xs">
                                            <span className="bg-background px-4 text-muted-foreground font-medium">
                                                Or continue with email
                                            </span>
                                        </div>
                                    </div>
                                    <form onSubmit={signupForm.handleSubmit(handleSignup)} className="space-y-4">
                                        <div className="space-y-2">
                                            <Label htmlFor="signup-name" className="text-xs font-bold uppercase tracking-wider">
                                                Full Name
                                            </Label>
                                            <Input
                                                id="signup-name"
                                                type="text"
                                                placeholder="John Doe"
                                                className=""
                                                {...signupForm.register("name")}
                                            />
                                            {signupForm.formState.errors.name && (
                                                <p className="text-xs text-red-500">{signupForm.formState.errors.name.message}</p>
                                            )}
                                        </div>

                                        <div className="space-y-2">
                                            <Label htmlFor="signup-email" className="text-xs font-bold uppercase tracking-wider">
                                                Email Address
                                            </Label>
                                            <div className="relative">
                                                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                                <Input
                                                    id="signup-email"
                                                    type="email"
                                                    placeholder="name@example.com"
                                                    className="pl-10 "
                                                    {...signupForm.register("email")}
                                                />
                                            </div>
                                            {signupForm.formState.errors.email && (
                                                <p className="text-xs text-red-500">{signupForm.formState.errors.email.message}</p>
                                            )}
                                        </div>

                                        <div className="space-y-2">
                                            <Label htmlFor="signup-password" className="text-xs font-bold uppercase tracking-wider">
                                                Password
                                            </Label>
                                            <div className="relative">
                                                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                                <Input
                                                    id="signup-password"
                                                    type={showPassword ? "text" : "password"}
                                                    placeholder="••••••••"
                                                    className="pl-10 pr-10 "
                                                    {...signupForm.register("password")}
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => setShowPassword(!showPassword)}
                                                    className="absolute right-3 top-1/2 -translate-y-1/2"
                                                >
                                                    {showPassword ? (
                                                        <EyeOff className="h-4 w-4 text-muted-foreground" />
                                                    ) : (
                                                        <Eye className="h-4 w-4 text-muted-foreground" />
                                                    )}
                                                </button>
                                            </div>
                                            {signupForm.formState.errors.password && (
                                                <p className="text-xs text-red-500">{signupForm.formState.errors.password.message}</p>
                                            )}
                                        </div>

                                        <div className="space-y-2">
                                            <Label htmlFor="confirm-password" className="text-xs font-bold uppercase tracking-wider">
                                                Confirm Password
                                            </Label>
                                            <div className="relative">
                                                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                                <Input
                                                    id="confirm-password"
                                                    type={showConfirmPassword ? "text" : "password"}
                                                    placeholder="••••••••"
                                                    className="pl-10 pr-10 "
                                                    {...signupForm.register("confirmPassword")}
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                                    className="absolute right-3 top-1/2 -translate-y-1/2"
                                                >
                                                    {showConfirmPassword ? (
                                                        <EyeOff className="h-4 w-4 text-muted-foreground" />
                                                    ) : (
                                                        <Eye className="h-4 w-4 text-muted-foreground" />
                                                    )}
                                                </button>
                                            </div>
                                            {signupForm.formState.errors.confirmPassword && (
                                                <p className="text-xs text-red-500">{signupForm.formState.errors.confirmPassword.message}</p>
                                            )}
                                        </div>

                                        <Button type="submit" disabled={isLoading} className="w-full h-12 bg-primary text-on-primary hover:bg-primary/90">
                                            {isLoading ? "Creating account..." : "Create Account"}
                                            <ArrowRight className="ml-2 h-4 w-4" />
                                        </Button>
                                    </form>
                                </CardContent>
                            </Card>
                        </TabsContent>
                    </Tabs>

                    
                </div>
            </div>  
        </div>
    );
}