"use client";

import { useTranslate } from "@/hooks/useTranslate";
import { useLocale } from "next-intl";
import { memo, useMemo } from "react";

interface TranslateProps {
  text: string;
  fallback?: string;
  className?: string;
  showLoadingIndicator?: boolean;
  loadingText?: string;
}

/**
 * A simple component to translate text dynamically.
 * Uses the useTranslate hook with batching support.
 */
export const Translate = memo(function Translate({ 
  text, 
  fallback, 
  className,
  showLoadingIndicator = false,
  loadingText = "..."
}: TranslateProps) {
  const locale = useLocale();
  const { translatedText, isLoading, error } = useTranslate(text, locale);

  // Use fallback or original text if there's an error
  const displayText = useMemo(() => {
    if (error && fallback) {
      return fallback;
    }
    if (error) {
      return text;
    }
    return translatedText || text;
  }, [translatedText, error, text, fallback]);

  // Show loading indicator if needed
  if (isLoading && showLoadingIndicator) {
    return <span className={className}>{loadingText}</span>;
  }

  return <span className={className}>{displayText}</span>;
});

// Add display name for debugging
Translate.displayName = 'Translate';