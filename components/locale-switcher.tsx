"use strict";

import { useLocale } from "next-intl";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Languages } from "lucide-react";
import { usePathname, useRouter } from "@/i18n/navigation";
import { useParams } from "next/navigation";
import { cn } from "@/lib/utils";

export default function LocaleSwitcher() {
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const params = useParams();

  const onLocaleChange = (nextLocale: string) => {
    router.replace(
      // @ts-ignore
      { pathname, params },
      { locale: nextLocale }
    );
  };

  const languages = [
    { code: "en", name: "English", flag: "🇺🇸" },
    { code: "ar", name: "العربية", flag: "🇸🇦" },
  ];

  const currentLang = languages.find((l) => l.code === locale);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className="h-9 px-3 flex items-center gap-2 hover:bg-accent hover:text-accent-foreground transition-all duration-200"
        >
          <span className="text-lg leading-none">{currentLang?.flag}</span>
          <span className="text-sm font-medium hidden sm:inline-block">
            {currentLang?.name}
          </span>
          <Languages className="h-4 w-4 opacity-50" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40 p-1">

        {languages.map((lang) => (
          <DropdownMenuItem
            key={lang.code}
            onClick={() => onLocaleChange(lang.code)}
            className={cn(
              "flex items-center gap-3 px-3 py-2 cursor-pointer rounded-sm transition-colors",
              locale === lang.code ? "bg-accent text-accent-foreground font-medium" : "hover:bg-muted"
            )}
          >
            <span className="text-sm">{lang.name}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
