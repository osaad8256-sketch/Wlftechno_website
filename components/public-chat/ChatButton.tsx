"use client";

import { MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";

interface ChatButtonProps {
  isOpen: boolean;
  onClick: () => void;
}

export default function ChatButton({ isOpen, onClick }: ChatButtonProps) {
  const t = useTranslations("publicChat");
  return (
    <div className="fixed bottom-4  right-6 z-48 flex flex-col items-center gap-2">

      {/* Bubble */}
      {!isOpen && (
        <div className=" text-sm px-4 py-2 rounded-full shadow-lg animate-bounce z-48">
          {t("chat")} 
        </div>
      )}

      {/* Button */}
      <Button
        size="icon-lg"
        className={cn(
          "rounded-full w-16 h-16 shadow-2xl transition-all duration-300 flex items-center justify-center ",
          isOpen ? "opacity-0 pointer-events-none" : "opacity-100"
        )}
        onClick={onClick}
      >
        <MessageSquare className="w-24 h-32 scale-110" />
      </Button>

    </div>
  );
}
