// app/[locale]/reset-password/page.tsx
"use client";

import { useState, useEffect } from "react";
import { supabase } from "@/app/[locale]/supabase-client";
import { useTranslations, useLocale } from "next-intl";
import { useRouter } from "next/navigation";
import { Loader2, Lock, Eye, EyeOff, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function ResetPasswordPage() {
  const t = useTranslations("auth");
  const locale = useLocale();
  const router = useRouter();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sessionReady, setSessionReady] = useState(false);

  // Supabase بيبعت الـ token في الـ URL hash
  // لازم نستنى حتى يعمل exchange للـ session
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" && session) {
        setSessionReady(true);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const validatePassword = (pass: string) => {
    if (pass.length < 8) return t("passwordTooShort") || "Password must be at least 8 characters";
    if (!/[A-Z]/.test(pass)) return t("passwordNeedsUpper") || "Password must contain an uppercase letter";
    if (!/[0-9]/.test(pass)) return t("passwordNeedsNumber") || "Password must contain a number";
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const validationError = validatePassword(password);
    if (validationError) { setError(validationError); return; }

    if (password !== confirmPassword) {
      setError(t("passwordsDoNotMatch") || "Passwords do not match");
      return;
    }

    setLoading(true);

    const { error } = await supabase.auth.updateUser({ password });

    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }

    setDone(true);
    setLoading(false);

    // روّح للـ login بعد 3 ثواني
    setTimeout(() => router.push(`/${locale}/login`), 3000);
  };

  // لو الـ session مش جاهزة لسه
  if (!sessionReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center space-y-4">
          <Loader2 className="w-10 h-10 animate-spin text-primary mx-auto" />
          <p className="text-muted-foreground text-sm">
            {t("verifyingLink") || "Verifying your reset link..."}
          </p>
        </div>
      </div>
    );
  }

  if (done) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-4">
        <div className="w-full max-w-md text-center space-y-6">
          <div className="w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center mx-auto">
            <CheckCircle className="w-8 h-8 text-emerald-600" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground mb-2">
              {t("passwordUpdated") || "Password Updated!"}
            </h1>
            <p className="text-muted-foreground text-sm">
              {t("redirectingToLogin") || "Redirecting you to login..."}
            </p>
          </div>
          <Loader2 className="w-5 h-5 animate-spin text-primary mx-auto" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="w-full max-w-md space-y-8">

        <div className="text-center">
          <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
            <Lock className="w-7 h-7 text-primary" />
          </div>
          <h1 className="text-2xl font-bold text-foreground">
            {t("resetPassword") || "Reset Password"}
          </h1>
          <p className="text-muted-foreground text-sm mt-2">
            {t("enterNewPassword") || "Enter your new password below."}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">

          <div className="space-y-2">
            <label className="text-sm font-medium text-foreground">
              {t("newPassword") || "New Password"}
            </label>
            <div className="relative">
              <Input
                type={showPassword ? "text" : "password"}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={loading}
                className="h-12 pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-foreground">
              {t("confirmPassword") || "Confirm Password"}
            </label>
            <Input
              type={showPassword ? "text" : "password"}
              placeholder="••••••••"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              disabled={loading}
              className="h-12"
            />
          </div>

          {/* Password strength hints */}
          <ul className="space-y-1">
            {[
              { test: password.length >= 8, label: t("min8Chars") || "At least 8 characters" },
              { test: /[A-Z]/.test(password), label: t("uppercaseLetter") || "One uppercase letter" },
              { test: /[0-9]/.test(password), label: t("oneNumber") || "One number" },
            ].map((rule, i) => (
              <li key={i} className={`flex items-center gap-2 text-xs ${rule.test ? "text-emerald-600" : "text-muted-foreground"}`}>
                <div className={`w-1.5 h-1.5 rounded-full ${rule.test ? "bg-emerald-500" : "bg-muted-foreground/40"}`} />
                {rule.label}
              </li>
            ))}
          </ul>

          {error && (
            <div className="bg-rose-50 border border-rose-200 rounded-lg px-4 py-3">
              <p className="text-sm text-rose-600">{error}</p>
            </div>
          )}

          <Button type="submit" className="w-full h-12 font-semibold" disabled={loading}>
            {loading ? (
              <><Loader2 className="w-4 h-4 animate-spin mr-2" /> {t("updating") || "Updating..."}</>
            ) : (
              t("updatePassword") || "Update Password"
            )}
          </Button>
        </form>

      </div>
    </div>
  );
}