"use client";

import { useState, useRef } from "react";
import { Send, Paperclip, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { useTranslations } from "next-intl";

interface ChatInputProps {
  onSendMessage: (message: string, files?: File[]) => Promise<void> | void;
}

export default function ChatInput({ onSendMessage }: ChatInputProps) {
  const [message, setMessage] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const t = useTranslations("publicChat");
  const handleSend = async () => {
    if (message.trim() || fileInputRef.current?.files?.length) {
      if (fileInputRef.current?.files?.length) {
        setIsUploading(true);
        const files = Array.from(fileInputRef.current.files);
        try {
          await onSendMessage(message.trim(), files);
          setMessage("");
          if (fileInputRef.current) {
            fileInputRef.current.value = "";
          }
        } catch (error) {
          toast.error("Failed to send message with file.");
        } finally {
          setIsUploading(false);
        }
      } else {
        await onSendMessage(message.trim());
        setMessage("");
      }
    }
  };

  const handleFileAttach = () => {
    fileInputRef.current?.click();
  };

  return (
    <div className="flex items-center gap-2">
      <Input
        type="text"
        placeholder={t("messagePlaceholder")}
        className="flex-1 h-11 rounded-xl bg-white border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#4f46e5] focus:border-transparent text-sm"
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            handleSend();
          }
        }}
      />
      <input
        type="file"
        ref={fileInputRef}
        className="hidden"
        onChange={handleSend}
        multiple
        accept="image/*,.pdf,.doc,.docx,.txt"
      />
      <Button
        size="icon"
        variant="outline"
        onClick={handleFileAttach}
        disabled={isUploading}
        className="h-11 w-11 rounded-xl border-gray-200 text-gray-600 hover:bg-[#eef2ff] hover:border-[#4f46e5] hover:text-[#4f46e5] transition-all duration-200"
      >
        {isUploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Paperclip className="w-4 h-4" />}
      </Button>
      <Button
        size="icon"
        onClick={handleSend}
        disabled={isUploading || (!message.trim() && (!fileInputRef.current?.files?.length || fileInputRef.current?.files?.length === 0))}
        className="h-11 w-11 rounded-xl  shadow-md hover:shadow-lg transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <Send className="w-4 h-4" />
      </Button>
    </div>
  );
}