import { Wrench } from "lucide-react";
import Image from "next/image";
import { useTranslations } from 'next-intl';

export function MaintenancePage() {
  const t = useTranslations('Maintenance');
  
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-zinc-50 dark:bg-zinc-950 p-4 relative overflow-hidden">
      <div className="absolute inset-0 w-full h-full bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-primary/10 via-background to-background pointer-events-none" />
      
      <div className="relative z-10 max-w-lg w-full space-y-8 text-center flex flex-col items-center">
        <div className="relative w-32 h-32 flex items-center justify-center rounded-full overflow-hidden shadow-2xl mb-4 bg-background border-4 border-primary/20">
          <Image
            src="/favicon.ico"
            alt={t('altLogo')}
            fill
            className="object-cover"
            priority
          />
        </div>
        
        <div className="flex justify-center">
          <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center shadow-inner">
            <Wrench className="w-10 h-10 text-primary animate-pulse" />
          </div>
        </div>
        
        <div className="space-y-4">
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 uppercase">
            {t('title')}
          </h1>
          <p className="text-lg text-zinc-600 dark:text-zinc-400 max-w-md mx-auto">
            {t('description')}
          </p>
        </div>
        
        <div className="pt-8">
          <div className="w-16 h-1 bg-primary/20 mx-auto rounded-full overflow-hidden">
            <div className="w-full h-full bg-primary animate-[pulse_2s_ease-in-out_infinite] origin-left" />
          </div>
        </div>
      </div>
    </div>
  );
}