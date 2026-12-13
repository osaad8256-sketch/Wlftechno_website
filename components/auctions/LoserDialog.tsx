"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
    Frown, 
    ArrowRight, 
    History,
    TrendingUp,
    Zap,
    ChevronRight,
    Loader2,
    X,
    Wallet,
    CheckCircle2
} from "lucide-react";
import {
    Dialog,
    DialogContent,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { supabase } from "@/app/[locale]/supabase-client";
import { toast } from "sonner";
import { useTranslations, useLocale } from "next-intl";
import { formatAed } from "@/lib/pricing";
import { Link } from "@/i18n/navigation";
import { Badge } from "../ui/badge";

interface LoserDialogProps {
    isOpen: boolean;
    onClose: () => void;
    productName: string;
    productImage: string;
    roomId: string;
    userId: string;
    notificationKey: string;
    highestBid?: number;
    yourBid?: number;
    winnerName?: string;
    locale?: string;
}

export function LoserDialog({
    isOpen,
    onClose,
    productName,
    productImage,
    roomId,
    userId,
    notificationKey,
    highestBid,
    yourBid,
    winnerName,
    locale: propLocale,
}: LoserDialogProps) {
    const t = useTranslations("auctionLoser");
    const contextLocale = useLocale();
    const locale = propLocale || contextLocale;
    const [activeRooms, setActiveRooms] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [isJoining, setIsJoining] = useState<string | null>(null);
    const [isClosed, setIsClosed] = useState(false);

    // Mark notification as shown
    const markAsShown = () => {
        const shownNotifications = JSON.parse(
            localStorage.getItem("shown_auction_notifications") || "{}"
        );
        shownNotifications[notificationKey] = Date.now();
        localStorage.setItem("shown_auction_notifications", JSON.stringify(shownNotifications));
    };

    const handleDismiss = () => {
        markAsShown();
        setIsClosed(true);
        setTimeout(() => {
            onClose();
        }, 300);
    };

    useEffect(() => {
        if (isOpen) {
            fetchActiveRooms();

            const channel = supabase
                .channel('loser-dialog-updates')
                .on(
                    'postgres_changes',
                    { event: 'UPDATE', schema: 'public', table: 'auctions_rooms', filter: 'status=eq.active' },
                    () => fetchActiveRooms()
                )
                .subscribe();

            return () => {
                supabase.removeChannel(channel);
            };
        }
    }, [isOpen]);

    const fetchActiveRooms = async () => {
        setIsLoading(true);
        try {
            const { data, error } = await supabase
                .from("auctions_rooms")
                .select(`
                    id,
                    name,
                    image,
                    end_time,
                    status,
                    entry_fee
                `)
                .eq("status", "active")
                .neq("id", roomId)
                .gt("end_time", new Date().toISOString())
                .limit(4);

            if (error) throw error;
            setActiveRooms(data || []);
        } catch (error) {
            console.error("Error fetching rooms:", error);
        } finally {
            setIsLoading(false);
        }
    };

    const handleJoinRoom = async (targetRoomId: string) => {
        setIsJoining(targetRoomId);
        try {
            markAsShown();
            onClose();
            window.location.href = `/${locale}/auctions/rooms/${targetRoomId}`;
        } catch (error) {
            console.error("Error joining room:", error);
            toast.error(t("failedToJoin"));
        } finally {
            setIsJoining(null);
        }
    };

    const handleDontShowAgain = () => {
        // Mark as permanently dismissed
        const dismissedNotifications = JSON.parse(
            localStorage.getItem("dismissed_auction_notifications") || "{}"
        );
        dismissedNotifications[notificationKey] = true;
        localStorage.setItem("dismissed_auction_notifications", JSON.stringify(dismissedNotifications));
        handleDismiss();
    };

    return (
        <Dialog open={isOpen && !isClosed} onOpenChange={(open) => {
            if (!open) handleDismiss();
        }}>
            <DialogContent className="sm:max-w-[550px] p-0 overflow-hidden border-none rounded-[2.5rem] bg-background shadow-2xl">
                <AnimatePresence mode="wait">
                    <motion.div
                        key="loser-content"
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        className="flex flex-col"
                    >
                        {/* Header Section */}
                        <div className="relative p-8 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white overflow-hidden">
                            <div className="absolute top-0 right-0 w-64 h-64 bg-primary/10 rounded-full -mr-32 -mt-32 blur-3xl" />
                            
                            <button 
                                onClick={handleDismiss}
                                className="absolute top-4 right-4 p-2 rounded-full bg-white/10 hover:bg-white/20 transition-colors z-20"
                            >
                                <X className="w-4 h-4" />
                            </button>

                            <div className="relative z-10 space-y-4 text-center py-4">
                                <div className="w-20 h-20 rounded-full bg-white/10 flex items-center justify-center mx-auto mb-4 border border-white/20 backdrop-blur-sm">
                                    <Frown className="w-10 h-10 text-slate-300" />
                                </div>
                                <h2 className="text-3xl font-black tracking-tight">
                                    {winnerName ? t("outbidBy", { name: winnerName }) : t("betterLuckNextTime")}
                                </h2>
                                <p className="text-slate-400 text-sm font-medium max-w-[80%] mx-auto">
                                    {t("outbidMessage", { product: productName })}
                                </p>
                            </div>
                        </div>

                        {/* Bid Comparison */}
                        {(highestBid || yourBid) && (
                            <div className="p-6 bg-muted/20 border-b border-border/40">
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="text-center p-4 rounded-2xl bg-red-50">
                                        <p className="text-[10px] font-black uppercase text-red-500 mb-1">{t("yourBid")}</p>
                                        <p className="text-2xl font-black text-red-500">{formatAed(yourBid || 0, locale)}</p>
                                    </div>
                                    <div className="text-center p-4 rounded-2xl bg-emerald-50">
                                        <p className="text-[10px] font-black uppercase text-emerald-500 mb-1">{t("winningBid")}</p>
                                        <p className="text-2xl font-black text-emerald-500">{formatAed(highestBid || 0, locale)}</p>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Actions Section */}
                        <div className="p-8 space-y-8">
                            <div className="grid grid-cols-2 gap-4">
                                <Button 
                                    onClick={handleDismiss}
                                    variant="outline"
                                    className="h-28 rounded-3xl border-2 flex flex-col gap-3 hover:bg-red-50 hover:border-red-200 group transition-all"
                                >
                                    <X className="w-8 h-8 text-muted-foreground group-hover:text-red-500 transition-colors" />
                                    <span className="font-black text-[10px] uppercase tracking-widest leading-tight">{t("close")}</span>
                                </Button>
                                <Button 
                                    onClick={() => {
                                        if (activeRooms.length > 0) handleJoinRoom(activeRooms[0].id);
                                        else handleDismiss();
                                    }}
                                    className="h-28 rounded-3xl bg-primary text-white flex flex-col gap-3 shadow-xl shadow-primary/20 hover:shadow-primary/40 group transition-all"
                                >
                                    <Zap className="w-8 h-8 group-hover:animate-pulse" />
                                    <span className="font-black text-[10px] uppercase tracking-widest leading-tight">{t("joinNewRoom")}</span>
                                </Button>
                            </div>

                            <div className="space-y-6">
                                <div className="flex items-center justify-between">
                                    <h3 className="font-black text-lg tracking-tight flex items-center gap-2 text-primary">
                                        <TrendingUp className="w-5 h-5" />
                                        {t("tryOtherAuctions")}
                                    </h3>
                                    <Link href="/auctions" onClick={handleDismiss} className="text-[10px] font-black uppercase tracking-widest text-primary hover:underline">
                                        {t("viewAll")}
                                    </Link>
                                </div>

                                {isLoading ? (
                                    <div className="flex flex-col items-center justify-center py-12 space-y-4 opacity-50">
                                        <Loader2 className="w-8 h-8 animate-spin text-primary" />
                                        <p className="text-[10px] font-black uppercase tracking-[0.2em]">{t("findingRooms")}</p>
                                    </div>
                                ) : activeRooms.length > 0 ? (
                                    <div className="grid gap-3">
                                        {activeRooms.map((room) => (
                                            <button 
                                                key={room.id}
                                                onClick={() => handleJoinRoom(room.id)}
                                                disabled={isJoining === room.id}
                                                className="group p-4 rounded-2xl border border-border/50 bg-muted/30 hover:border-primary/30 hover:bg-primary/[0.02] transition-all flex items-center gap-4 text-left w-full"
                                            >
                                                <div className="w-14 h-14 rounded-xl overflow-hidden relative shrink-0 border border-border/50 shadow-sm">
                                                    <img src={room.image || "/placeholder.png"} alt={room.name} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" />
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <p className="font-black text-sm truncate group-hover:text-primary transition-colors">{room.name}</p>
                                                    <div className="flex items-center gap-2 mt-1">
                                                        <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 border-none text-[8px] font-black uppercase tracking-tighter h-5 px-1.5">
                                                            {t("liveNow")}
                                                        </Badge>
                                                        <p className="text-[10px] font-bold text-muted-foreground">
                                                            {formatAed(room.entry_fee, locale)} {t("entry")}
                                                        </p>
                                                    </div>
                                                </div>
                                                <div className="w-10 h-10 rounded-xl flex items-center justify-center transition-all group-hover:bg-primary group-hover:text-white bg-white shadow-sm border border-border/40">
                                                    {isJoining === room.id ? (
                                                        <Loader2 className="w-4 h-4 animate-spin" />
                                                    ) : (
                                                        <ChevronRight className="w-5 h-5" />
                                                    )}
                                                </div>
                                            </button>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="text-center py-10 bg-muted/20 rounded-3xl border-2 border-dashed border-border/60">
                                        <History className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
                                        <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">{t("noOtherRooms")}</p>
                                        <p className="text-[9px] text-muted-foreground/60 mt-1">{t("checkBackLater")}</p>
                                    </div>
                                )}
                            </div>

                            <div className="text-center">
                                <button
                                    onClick={handleDontShowAgain}
                                    className="text-[9px] font-black uppercase tracking-widest text-muted-foreground/50 hover:text-muted-foreground transition-colors"
                                >
                                    {t("dontShowAgain")}
                                </button>
                            </div>
                        </div>
                    </motion.div>
                </AnimatePresence>
            </DialogContent>
        </Dialog>
    );
}