"use client";

import { X,  Loader2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Message } from "@/app/[locale]/types/chat";
import MessageBubble from "./MessageBubble";
import ChatInput from "./ChatInput";
import { RefObject, useState } from "react";
import { useTranslations } from "next-intl";

interface ChatWindowProps {
  onClose: () => void;
  messages: Message[];
  onSendMessage: (message: string, files?: File[]) => Promise<void> | void;
  currentUserId: string | null;
  chatWindowRef: RefObject<HTMLDivElement | null>;
  username: string | null;
  onLoadOlderMessages: () => void;
  hasMore: boolean;
}

export default function ChatWindow({
  onClose,
  messages,
  onSendMessage,
  currentUserId,
  chatWindowRef,
  username,
  onLoadOlderMessages,
  hasMore,
}: ChatWindowProps) {
  const [isMinimized, setIsMinimized] = useState(false);
  const t = useTranslations("publicChat");

  return (
    <AnimatePresence>
      {!isMinimized ? (
        <motion.div
          initial={{ opacity: 0, y: 100, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 100, scale: 0.9 }}
          transition={{ duration: 0.3, type: "spring" }}
          className="fixed bottom-4 right-6 w-4/5 h-[600px] lg:w-[380px] lg:h-[600px] bg-primary  rounded-2xl shadow-2xl text-white flex flex-col overflow-hidden z-48 border border-gray-200"
        >
          {/* Premium Header */}
          <div className="flex items-center justify-between px-5 py-4   shadow-lg">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center backdrop-blur-sm shadow-inner">
                <span className="text-lg font-bold">W</span>
              </div>
              <div>
                <h3 className="text-base font-bold  leading-tight">{t("support")}</h3>
                <div className="flex items-center gap-1.5">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-300 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-green-300"></span>
                  </span>
                  <span className="text-[11px] font-medium text-white/90 uppercase tracking-wider">{t("online")}</span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                onClick={onClose}
                className="text-white hover:bg-white/10 rounded-full w-8 h-8 transition-all duration-200"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
          </div>

          {/* Load Older Messages Button */}
          {hasMore && (
            <div className="px-4 pt-3 pb-2 bg-gradient-to-b from-white to-gray-50">
              <button
                onClick={onLoadOlderMessages}
                className="w-full flex items-center justify-center gap-3 text-xs font-semibold py-2.5 rounded-xl bg-[#eef2ff] text-[#4f46e5] hover:bg-[#e0e7ff] transition-all duration-200 hover:shadow-md"
              >
                <Loader2 className="animate-spin" />
              </button>
            </div>
          )}

          {/* Messages Area */}
          <div
            ref={chatWindowRef}
            className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-gradient-to-b from-gray-50 to-white custom-scrollbar"
          >
            {messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center space-y-4">
                <motion.div
                  transition={{ duration: 3, repeat: Infinity, repeatType: "loop" }}
                  className="w-20 h-20  rounded-full flex items-center justify-center shadow-lg"
                >
                  <span className="text-3xl">👋</span>
                </motion.div>
                <div>
                  <p className="text-gray-800 font-bold text-xl"> {t("hello")} {username || "Guest"}!</p>
                  <p className="text-gray-500 text-sm mt-1">{t("help")}</p>
                </div>
                <div className="flex gap-2 mt-2">
                  <span className="px-3 py-1 bg-gray-100 rounded-full text-xs text-gray-600"> {t("Quick")}</span>
                  <span className="px-3 py-1 bg-gray-100 rounded-full text-xs text-gray-600"> 24/7 {t("supports")}</span>
                </div>
              </div>
            ) : (
              messages.map((msg, index) => (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                >
                  <MessageBubble
                    message={msg}
                    isOwnMessage={msg.sender_id === currentUserId}
                  />
                </motion.div>
              ))
            )}
          </div>

          {/* Input Area */}
          <div className="p-4  border-t border-gray-200 shadow-lg">
            <ChatInput onSendMessage={onSendMessage} />
          </div>
        </motion.div>
      ) : (
        // Minimized Chat Button
        <motion.button
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.8 }}
          onClick={() => setIsMinimized(false)}
          className="fixed bottom-6 right-6  text-white p-4 rounded-full shadow-2xl hover:shadow-xl transition-all duration-300 group z-50"
        >
          <div className="relative">
            <span className="text-2xl">💬</span>
            {messages.length > 0 && (
              <span className="absolute -top-2 -right-2 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center animate-pulse">
                {messages.length}
              </span>
            )}
            <span className="absolute inset-0 rounded-full /20 scale-0 group-hover:scale-100 transition-transform duration-300"></span>
          </div>
        </motion.button>
      )}
    </AnimatePresence>
  );
}