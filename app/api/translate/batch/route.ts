import { NextResponse } from "next/server";

export async function POST(req: Request) {
    try {
        const { texts, targetLang } = await req.json();
        
        if (!texts || !targetLang || texts.length === 0) {
            return NextResponse.json({ translations: {} });
        }
        
        const translations: Record<string, string> = {};
        
        // Translate in parallel but limited concurrency
        const concurrency = 3;
        const results = [];
        
        for (let i = 0; i < texts.length; i += concurrency) {
            const batch = texts.slice(i, i + concurrency);
            const batchPromises = batch.map(async (text: string) => {
                try {
                    const response = await fetch(`${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/api/translate`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ text, targetLang }),
                    });
                    const data = await response.json();
                    return { text, translation: data.translation || text };
                } catch {
                    return { text, translation: text };
                }
            });
            
            const batchResults = await Promise.all(batchPromises);
            results.push(...batchResults);
            
            // Delay between batches to avoid rate limiting
            if (i + concurrency < texts.length) {
                await new Promise(resolve => setTimeout(resolve, 500));
            }
        }
        
        for (const result of results) {
            translations[result.text] = result.translation;
        }
        
        return NextResponse.json({ translations });
        
    } catch (error) {
        console.error("Batch translation error:", error);
        return NextResponse.json({ translations: {} });
    }
}