"use client";

import { useState, useEffect, useRef } from 'react';

export function useTranslate(text: string, targetLang: string) {
    const [translatedText, setTranslatedText] = useState(text);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [progress, setProgress] = useState(0);
    const mountedRef = useRef(true);
    const abortControllerRef = useRef<AbortController | null>(null);

    useEffect(() => {
        mountedRef.current = true;
        
        const doTranslate = async () => {
            // If no text or target language is English, don't translate
            if (!text || targetLang === 'en') {
                setTranslatedText(text);
                setIsLoading(false);
                setProgress(100);
                return;
            }

            // Don't translate if text is too short or looks like already translated
            if (text.length < 3) {
                setTranslatedText(text);
                setIsLoading(false);
                return;
            }

            setIsLoading(true);
            setError(null);
            setProgress(0);
            
            // Simulate progress
            const progressInterval = setInterval(() => {
                setProgress(prev => Math.min(prev + 10, 90));
            }, 200);
            
            // Cancel previous request
            if (abortControllerRef.current) {
                abortControllerRef.current.abort();
            }
            
            const controller = new AbortController();
            abortControllerRef.current = controller;

            try {
                const response = await fetch('/api/translate', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                        text,
                        targetLang,
                    }),
                    signal: controller.signal,
                });

                clearInterval(progressInterval);
                setProgress(100);

                if (!response.ok) {
                    throw new Error(`Translation failed with status ${response.status}`);
                }

                const data = await response.json();
                
                if (data.translation && data.translation !== 'null') {
                    // Make sure we don't lose the original text length
                    const translated = data.translation;
                    // If translation is significantly shorter than original, might be truncated
                    if (translated.length < text.length * 0.3 && text.length > 100) {
                        console.warn('Translation might be truncated:', { original: text.length, translated: translated.length });
                        // Still use it but log warning
                    }
                    setTranslatedText(translated);
                } else {
                    setTranslatedText(text);
                    setError("Translation returned empty result");
                }
            } catch (err) {
                clearInterval(progressInterval);
                if (err instanceof Error && err.name === 'AbortError') {
                    console.log('Translation request aborted');
                    return;
                }
                
                console.error('Translation error:', err);
                setError(err instanceof Error ? err.message : 'Translation failed');
                setTranslatedText(text); // Fallback to original text
            } finally {
                if (mountedRef.current) {
                    setIsLoading(false);
                }
                clearInterval(progressInterval);
            }
        };

        // Debounce to avoid too many requests
        const timeoutId = setTimeout(doTranslate, 500);

        return () => {
            mountedRef.current = false;
            clearTimeout(timeoutId);
            if (abortControllerRef.current) {
                abortControllerRef.current.abort();
            }
        };
    }, [text, targetLang]);

    return {
        translatedText,
        isLoading,
        error,
        progress,
    };
}