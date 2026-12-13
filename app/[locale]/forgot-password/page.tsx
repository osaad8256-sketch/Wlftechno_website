// app/[locale]/forgot-password/page.tsx
"use client";

import { useState } from "react";
import { supabase } from "@/app/[locale]/supabase-client";
import { useTranslations, useLocale } from "next-intl";
import { Loader2, Mail, ArrowLeft, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Link from "next/link";

export default function ForgotPasswordPage() {
  const t = useTranslations("auth");
  const locale = useLocale();

  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/${locale}/reset-password`,
    });

    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }

    setSent(true);
    setLoading(false);
  };

  if (sent) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-4">
        <div className="w-full max-w-md text-center space-y-6">
          <div className="w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center mx-auto">
            <CheckCircle className="w-8 h-8 text-emerald-600" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground mb-2">
              {t("checkYourEmail") || "Check your email"}
            </h1>
            <p className="text-muted-foreground text-sm leading-relaxed">
              {t("resetLinkSent") || "We sent a password reset link to"}{" "}
              <span className="font-semibold text-foreground">{email}</span>
            </p>
          </div>
          <p className="text-xs text-muted-foreground">
            {t("noEmailReceived") || "Didn't receive it? Check your spam folder or"}{" "}
            <button
              onClick={() => { setSent(false); setEmail(""); }}
              className="text-primary font-semibold hover:underline"
            >
              {t("tryAgain") || "try again"}
            </button>
          </p>
          <Link href={`/${locale}/login`}>
            <Button variant="outline" className="w-full">
              <ArrowLeft className="w-4 h-4 mr-2" />
              {t("backToLogin") || "Back to Login"}
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="w-full max-w-md space-y-8">

        <div className="text-center">
          <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
            <Mail className="w-7 h-7 text-primary" />
          </div>
          <h1 className="text-2xl font-bold text-foreground">
            {t("forgotPassword") || "Forgot Password?"}
          </h1>
          <p className="text-muted-foreground text-sm mt-2">
            {t("forgotPasswordDesc") || "Enter your email and we'll send you a reset link."}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium text-foreground">
              {t("email") || "Email address"}
            </label>
            <Input
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              disabled={loading}
              className="h-12"
            />
          </div>

          {error && (
            <div className="bg-rose-50 border border-rose-200 rounded-lg px-4 py-3">
              <p className="text-sm text-rose-600">{error}</p>
            </div>
          )}

          <Button type="submit" className="w-full h-12 font-semibold" disabled={loading}>
            {loading ? (
              <><Loader2 className="w-4 h-4 animate-spin mr-2" /> {t("sending") || "Sending..."}</>
            ) : (
              t("sendResetLink") || "Send Reset Link"
            )}
          </Button>
        </form>

        <div className="text-center">
          <Link href={`/${locale}/login`} className="text-sm text-muted-foreground hover:text-foreground flex items-center justify-center gap-2">
            <ArrowLeft className="w-4 h-4" />
            {t("backToLogin") || "Back to Login"}
          </Link>
        </div>

      </div>
    </div>
  );
}