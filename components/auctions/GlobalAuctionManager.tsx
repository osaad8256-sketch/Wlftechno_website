"use client";

import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/app/[locale]/supabase-client";
import { WinnerDialog } from "./WinnerDialog";
import { LoserDialog } from "./LoserDialog";
import { useLocale } from "next-intl";
import { toast } from "sonner";

interface NotificationState {
    [key: string]: number | boolean;
}

interface WinnerDataType {
    winnerAmount: number;
    productName: string;
    productImage: string;
    productId: string;
    roomId: string;
    roomProductId: string;
    userId: string;
    bidId: string;
}

interface LoserDataType {
    productName: string;
    productImage: string;
    roomId: string;
    userId: string;
    notificationKey: string;
    highestBid: number;
    yourBid: number;
    winnerName?: string;
}

export function GlobalAuctionManager() {
    const [userId, setUserId] = useState<string | null>(null);
    const [winnerData, setWinnerData] = useState<WinnerDataType | null>(null);
    const [loserData, setLoserData] = useState<LoserDataType | null>(null);
    const [isWinnerOpen, setIsWinnerOpen] = useState(false);
    const [isLoserOpen, setIsLoserOpen] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);
    const locale = useLocale();

    useEffect(() => {
        const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
            setUserId(session?.user?.id || null);
        });

        supabase.auth.getUser().then(({ data: { user } }) => {
            setUserId(user?.id || null);
        });

        return () => subscription.unsubscribe();
    }, []);

    const checkAuctions = useCallback(async () => {
        if (!userId || isProcessing) return;
        
        setIsProcessing(true);

        try {
            console.log("🔍 Checking auctions for user:", userId);

            // 1. جلب جميع مزايدات المستخدم
            const { data: userBids, error: bidsError } = await supabase
                .from("auction_bids")
                .select(`
                    id,
                    product_id,
                    room_id,
                    auction_id,
                    amount,
                    created_at,
                    auctions_rooms!room_id (
                        id,
                        name,
                        status,
                        end_time,
                        auction_id
                    ),
                    rooms_products!product_id (
                        id,
                        end_date,
                        winner_user_id,
                        is_settled,
                        is_ordered,
                        price,
                        products!product_id (
                            id,
                            name,
                            main_image,
                            description
                        )
                    )
                `)
                .eq("user_id", userId)
                .order("created_at", { ascending: false });

            if (bidsError) {
                console.error("Error fetching bids:", bidsError);
                return;
            }

            if (!userBids || userBids.length === 0) {
                console.log("No bids found for user");
                return;
            }

            console.log(`Found ${userBids.length} bids for user`);

            // 2. تجميع المنتجات الفريدة
            const uniqueProducts = new Map();
            for (const bid of userBids) {
                if (!bid.rooms_products || !bid.auctions_rooms) continue;
                
                const productId = bid.product_id;
                const existing = uniqueProducts.get(productId);
                
                if (!existing || bid.amount > existing.amount) {
                    uniqueProducts.set(productId, bid);
                }
            }

            console.log(`Unique products: ${uniqueProducts.size}`);

            // 3. جلب الـ notifications المعروضة سابقاً
            const shownNotifications: NotificationState = JSON.parse(
                localStorage.getItem("shown_auction_notifications") || "{}"
            );

            // 4. التحقق من كل منتج
            for (const bid of Array.from(uniqueProducts.values())) {
                const roomProduct = bid.rooms_products;
                const room = bid.auctions_rooms;

                if (!roomProduct || !room) continue;

                const notificationKey = `loser_${roomProduct.id}_${userId}`;
                
                // ✅ التحقق من انتهاء المنتج أو الروم بشكل صحيح
                // نستخدم end_date من rooms_products أولاً، لو مش موجود نستخدم end_time من room
                let endDate: Date | null = null;
                
                if (roomProduct.end_date) {
                    endDate = new Date(roomProduct.end_date);
                } else if (room.end_time) {
                    endDate = new Date(room.end_time);
                }
                
                const now = new Date();
                const isProductEnded = endDate ? endDate <= now : false;
                const isRoomCompleted = room.status === 'completed';
                const isEnded = isRoomCompleted || isProductEnded;
                
                console.log(`Product ${roomProduct.id}:`, {
                    endDate: endDate?.toISOString(),
                    now: now.toISOString(),
                    isEnded,
                    winner: roomProduct.winner_user_id,
                    isSettled: roomProduct.is_settled,
                    isOrdered: roomProduct.is_ordered
                });

                if (!isEnded) {
                    console.log(`Product ${roomProduct.id} not ended yet, skipping`);
                    continue;
                }

                // ✅ 5. معالجة الفائز (WINNER)
                if (roomProduct.winner_user_id === userId) {
                    console.log(`User is winner for product ${roomProduct.id}`);
                    
                    // لو تم الـ order بالفعل، نتخطى
                    if (roomProduct.is_ordered === true) {
                        console.log(`Product ${roomProduct.id} already ordered, skipping winner dialog`);
                        continue;
                    }
                    
                    // لو لسة معمولش order وعايزين نعرض الـ dialog
                    if (!roomProduct.is_ordered && !roomProduct.is_settled) {
                        // جلب أعلى مزايدة للمنتج
                        const { data: highestBid } = await supabase
                            .from("auction_bids")
                            .select("amount")
                            .eq("product_id", roomProduct.id)
                            .eq("is_return", false)
                            .order("amount", { ascending: false })
                            .limit(1)
                            .single();

                        console.log(`Showing winner dialog for product ${roomProduct.id}`);
                        
                        setWinnerData({
                            winnerAmount: highestBid?.amount || bid.amount || roomProduct.price || 0,
                            productName: roomProduct.products?.name || "Premium Piece",
                            productImage: roomProduct.products?.main_image || "",
                            productId: roomProduct.products?.id || "",
                            roomId: room.id,
                            roomProductId: roomProduct.id,
                            userId: userId,
                            bidId: bid.id
                        });
                        setIsWinnerOpen(true);
                        return; // عرض واحد فقط في كل مرة
                    }
                }
                // ✅ 6. معالجة الخاسر (LOSER)
                else if (roomProduct.winner_user_id !== userId && roomProduct.winner_user_id !== null) {
                    console.log(`User lost for product ${roomProduct.id}`);
                    
                    // التحقق من عدم عرضها من قبل
                    const hasBeenShown = shownNotifications[notificationKey];
                    
                    if (hasBeenShown) {
                        console.log(`Loser notification already shown for ${notificationKey}`);
                        continue;
                    }

                    // جلب اسم الفائز
                    let winnerName = "Another bidder";
                    if (roomProduct.winner_user_id) {
                        const { data: winner } = await supabase
                            .from("users")
                            .select("username, full_name")
                            .eq("id", roomProduct.winner_user_id)
                            .single();
                        winnerName = winner?.username || winner?.full_name || "Another bidder";
                    }

                    // جلب أعلى مزايدة للمنتج
                    const { data: highestBid } = await supabase
                        .from("auction_bids")
                        .select("amount")
                        .eq("product_id", roomProduct.id)
                        .eq("is_return", false)
                        .order("amount", { ascending: false })
                        .limit(1)
                        .single();

                    console.log(`Showing loser dialog for product ${roomProduct.id}`);
                    
                    setLoserData({
                        productName: roomProduct.products?.name || "Premium Piece",
                        productImage: roomProduct.products?.main_image || "",
                        roomId: room.id,
                        userId: userId,
                        notificationKey: notificationKey,
                        highestBid: highestBid?.amount || roomProduct.price || 0,
                        yourBid: bid.amount,
                        winnerName: winnerName
                    });
                    setIsLoserOpen(true);
                    return; // عرض واحد فقط في كل مرة
                }
            }
        } catch (error) {
            console.error("GlobalAuctionManager error:", error);
        } finally {
            setIsProcessing(false);
        }
    }, [userId, isProcessing]);

    // تحديث حالة is_ordered بعد إتمام الطلب
    const handleWinnerOrderComplete = useCallback(async (roomProductId: string) => {
        try {
            const { error } = await supabase
                .from("rooms_products")
                .update({
                    is_ordered: true,
                    updated_at: new Date().toISOString()
                })
                .eq("id", roomProductId);

            if (error) {
                console.error("Failed to update is_ordered:", error);
                toast.error("Failed to update order status");
                return false;
            }

            console.log(`✅ Product ${roomProductId} marked as ordered`);
            toast.success("Order completed successfully!");
            return true;
        } catch (error) {
            console.error("Error updating order status:", error);
            return false;
        }
    }, []);

    // تحديث حالة is_settled بعد تسوية الفائز
    const handleWinnerSettled = useCallback(async (roomProductId: string) => {
        try {
            const { error } = await supabase
                .from("rooms_products")
                .update({
                    is_settled: true,
                    updated_at: new Date().toISOString()
                })
                .eq("id", roomProductId);

            if (error) {
                console.error("Failed to update is_settled:", error);
                return false;
            }

            console.log(`✅ Product ${roomProductId} marked as settled`);
            return true;
        } catch (error) {
            console.error("Error updating settled status:", error);
            return false;
        }
    }, []);

    // حفظ أن الـ loser dialog تم عرضه
    const markLoserNotificationAsShown = useCallback((notificationKey: string) => {
        const shownNotifications: NotificationState = JSON.parse(
            localStorage.getItem("shown_auction_notifications") || "{}"
        );
        shownNotifications[notificationKey] = Date.now();
        localStorage.setItem("shown_auction_notifications", JSON.stringify(shownNotifications));
    }, []);

    // Re-run check when needed
    const refreshCheck = useCallback(() => {
        setTimeout(() => {
            setIsProcessing(false);
            checkAuctions();
        }, 1000);
    }, [checkAuctions]);

    useEffect(() => {
        if (userId) {
            // Initial check with delay to ensure all data is loaded
            setTimeout(checkAuctions, 3000);
            
            // Check on page visibility change (when user comes back to tab)
            const handleVisibilityChange = () => {
                if (document.visibilityState === 'visible') {
                    console.log("Page became visible, checking auctions...");
                    checkAuctions();
                }
            };
            document.addEventListener('visibilitychange', handleVisibilityChange);

            // Real-time listener for product updates
            const channel = supabase
                .channel('global-auction-updates')
                .on(
                    'postgres_changes',
                    { event: 'UPDATE', schema: 'public', table: 'rooms_products' },
                    (payload) => {
                        console.log("Product updated:", payload.new.id, payload.new);
                        checkAuctions();
                    }
                )
                .on(
                    'postgres_changes',
                    { event: 'UPDATE', schema: 'public', table: 'auctions_rooms' },
                    (payload) => {
                        console.log("Room updated:", payload.new.id, payload.new);
                        checkAuctions();
                    }
                )
                .on(
                    'postgres_changes',
                    { event: 'INSERT', schema: 'public', table: 'auction_bids' },
                    (payload) => {
                        console.log("New bid placed:", payload.new.id);
                        setTimeout(checkAuctions, 2000);
                    }
                )
                .subscribe();

            // Check every 15 seconds as fallback
            const interval = setInterval(checkAuctions, 15000);

            return () => {
                clearInterval(interval);
                document.removeEventListener('visibilitychange', handleVisibilityChange);
                supabase.removeChannel(channel);
            };
        }
    }, [userId, checkAuctions]);
    
    return (
        <>
            {winnerData && (
                <WinnerDialog
                    isOpen={isWinnerOpen}
                    onClose={async (isOrdered?: boolean) => {
                        setIsWinnerOpen(false);

                        if (isOrdered && winnerData.roomProductId) {
                            await handleWinnerOrderComplete(winnerData.roomProductId);
                        } else {
                            await handleWinnerSettled(winnerData.roomProductId);
                        }

                        setWinnerData(null);
                        refreshCheck();
                    }}
                    {...winnerData}
                />
            )}

            {loserData && (
                <LoserDialog
                    isOpen={isLoserOpen}
                    onClose={() => {
                        setIsLoserOpen(false);
                        markLoserNotificationAsShown(loserData.notificationKey);
                        setLoserData(null);
                        refreshCheck();
                    }}
                    {...loserData}
                    locale={locale}
                />
            )}
        </>
    );
}