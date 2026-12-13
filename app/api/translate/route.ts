import { NextResponse } from "next/server";

const translationCache = new Map<string, string>();

export async function POST(req: Request) {
    try {
        const body = await req.json();
        let { text, targetLang, sourceLang = "auto" } = body;

        if (!text || !targetLang) {
            return NextResponse.json({ translation: text });
        }

        // Return original if target is English
        if (targetLang === 'en') {
            return NextResponse.json({ translation: text });
        }

        // Check cache first
        const cacheKey = `${sourceLang}:${targetLang}:${text}`;
        if (translationCache.has(cacheKey)) {
            const cachedTranslation = translationCache.get(cacheKey);
            if (cachedTranslation && cachedTranslation !== 'null') {
                return NextResponse.json({ translation: cachedTranslation, cached: true });
            } else {
                translationCache.delete(cacheKey);
            }
        }

        let translation = null;

        // IMPORTANT: Clean and prepare text for translation
        // Don't trim or truncate the text
        const cleanedText = text
            .replace(/\r\n/g, ' ')  // Replace Windows line breaks with space
            .replace(/\n/g, ' ')    // Replace new lines with space
            .replace(/\r/g, ' ')    // Replace carriage returns with space
            .replace(/\s+/g, ' ')   // Replace multiple spaces with single space
            .trim();                // Only trim start/end, not truncate

        // Split very long text into chunks if needed (Google Translate has limits)
        const MAX_CHUNK_SIZE = 4500; // Google's limit is around 5000 characters
        let chunks: string[] = [];
        
        if (cleanedText.length > MAX_CHUNK_SIZE) {
            // Split by sentences if possible
            const sentences = cleanedText.split(/(?<=[.!?])\s+/);
            let currentChunk = '';
            
            for (const sentence of sentences) {
                if ((currentChunk + sentence).length > MAX_CHUNK_SIZE) {
                    if (currentChunk) chunks.push(currentChunk);
                    currentChunk = sentence;
                } else {
                    currentChunk += (currentChunk ? ' ' : '') + sentence;
                }
            }
            if (currentChunk) chunks.push(currentChunk);
        } else {
            chunks = [cleanedText];
        }

        // Try Google Translate first
        try {
            if (chunks.length === 1) {
                // Single chunk translation
                const googleUrl = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sourceLang}&tl=${targetLang}&dt=t&q=${encodeURIComponent(cleanedText)}`;
                
                const response = await fetch(googleUrl, {
                    headers: {
                        'User-Agent': 'Mozilla/5.0',
                    },
                    signal: AbortSignal.timeout(10000), // Increased timeout for long text
                });

                if (response.ok) {
                    const data = await response.json();
                    if (data && data[0]) {
                        // Join all translated parts
                        translation = data[0].map((part: any[]) => part[0]).join('');
                        console.log(` Google Translate success: "${text.substring(0, 50)}..." -> "${translation.substring(0, 50)}..."`);
                    }
                }
            } else {
                // Multiple chunks - translate each and combine
                console.log(`📦 Splitting long text into ${chunks.length} chunks`);
                const translatedChunks = await Promise.all(
                    chunks.map(async (chunk, index) => {
                        try {
                            const googleUrl = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sourceLang}&tl=${targetLang}&dt=t&q=${encodeURIComponent(chunk)}`;
                            const response = await fetch(googleUrl, {
                                headers: { 'User-Agent': 'Mozilla/5.0' },
                                signal: AbortSignal.timeout(10000),
                            });
                            if (response.ok) {
                                const data = await response.json();
                                return data[0]?.map((part: any[]) => part[0]).join('') || chunk;
                            }
                            return chunk;
                        } catch (err) {
                            console.error(`Chunk ${index} translation failed:`, err);
                            return chunk;
                        }
                    })
                );
                translation = translatedChunks.join(' ');
            }
        } catch (error) {
            console.log("Google Translate failed:", error);
        }

        // If Google fails, try Lingva
        if (!translation) {
            try {
                // For Lingva, also chunk if needed
                const textForLingva = cleanedText.substring(0, 2000); // Lingva has smaller limit
                const lingvaUrl = `https://lingva.ml/api/v1/${sourceLang}/${targetLang}/${encodeURIComponent(textForLingva)}`;
                const response = await fetch(lingvaUrl, {
                    headers: { 'User-Agent': 'Mozilla/5.0' },
                    signal: AbortSignal.timeout(10000),
                });

                if (response.ok) {
                    const data = await response.json();
                    if (data && data.translation) {
                        translation = data.translation;
                        console.log(`✅ Lingva success`);
                    }
                }
            } catch (error) {
                console.log("Lingva failed:", error);
            }
        }

        // If still no translation, return original text (but don't truncate)
        if (!translation) {
            console.log(`❌ Translation failed for text length: ${text.length}`);
            return NextResponse.json({ 
                translation: text,  // Return FULL original text
                fallback: true,
                error: "Translation temporarily unavailable"
            });
        }

        // Cache the translation
        translationCache.set(cacheKey, translation);
        
        // Clean old cache entries periodically
        if (translationCache.size > 500) {
            const entries = Array.from(translationCache.entries());
            const toDelete = entries.slice(0, 250);
            toDelete.forEach(([key]) => translationCache.delete(key));
        }

        return NextResponse.json({ translation, cached: false });

    } catch (error) {
        console.error("API Translate Error:", error);
        // Return original FULL text on error
        try {
            const body = await req.json();
            return NextResponse.json({ 
                translation: body.text,
                fallback: true,
                error: "Translation service error"
            });
        } catch {
            return NextResponse.json({ 
                translation: null,
                fallback: true
            });
        }
    }
}

export async function GET(req: Request) {
    return NextResponse.json({ 
        status: "ok", 
        message: "Translation API is working",
        cacheSize: translationCache.size
    });
}