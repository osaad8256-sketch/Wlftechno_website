"use client";

import { Message } from "@/app/[locale]/types/chat";
import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";
import FilePreview from "./FilePreview";

interface MessageBubbleProps {
  message: Message;
  isOwnMessage: boolean;
}

export default function MessageBubble({ message, isOwnMessage }: MessageBubbleProps) {
  return (
    <div
      className={cn(
        "flex flex-col max-w-[85%]",
        isOwnMessage ? "ml-auto items-end" : "items-start"
      )}
    >
      <div
        className={cn(
          "px-4 py-2.5 rounded-2xl text-[14px] leading-relaxed shadow-sm",
          isOwnMessage
            ? " text-black rounded-br-none"
            : "bg-[#eff6ff] text-[#1e293b] rounded-bl-none border border-[#bfdbfe] shadow-sm"
        )}
      >
        {message.message}
        {message.attachments && message.attachments.length > 0 && (
          <div className="mt-2 space-y-2">
            {message.attachments.map((file) => (
              <FilePreview key={file.id} fileUrl={file.file_url} fileType={file.file_type} />
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 mt-1 px-1">
        <span className="text-[10px] font-semibold text-[#64748b]">
          {formatDistanceToNow(new Date(message.created_at), { addSuffix: true })}
        </span>
        {isOwnMessage && (
          <span className="text-[10px] text-indigo-400">✓✓</span>
        )}
      </div>
    </div>
  );
}
