import type { ReactNode } from 'react'

import { LanguageToggle } from '@/components/layout/language-toggle'
import { ThemeToggle } from '@/components/layout/theme-toggle'
import { t } from '@/i18n'

/** Illustrative ePaper shelf label shown on the auth screens. */
function LabelMock() {
  return (
    <div className="relative mx-auto w-full max-w-sm">
      <div className="absolute -inset-6 rounded-3xl bg-primary-foreground/5 blur-2xl" aria-hidden />
      <div className="relative rotate-[-3deg] rounded-xl border-[10px] border-zinc-800 bg-[#f1f0ea] p-4 text-zinc-900 shadow-2xl">
        <p className="text-sm font-bold tracking-tight">{t('Organic Whole Milk 1L')}</p>
        <div className="mt-2 flex items-end justify-between">
          <p className="text-5xl leading-none font-black text-red-600">
            2<span className="align-top text-2xl">.49</span>
          </p>
          <p className="text-right text-[10px] leading-tight">
            €2.49 / L<br />
            SKU 400-1123
          </p>
        </div>
        <div className="mt-3 flex h-6 gap-[2px]" aria-hidden>
          {Array.from({ length: 38 }, (_, i) => (
            <span key={i} className="bg-zinc-900" style={{ width: (i * 7) % 3 === 0 ? 3 : 1 }} />
          ))}
        </div>
      </div>
    </div>
  )
}

const YEAR = new Date().getFullYear()

export function AuthLayout({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="grid min-h-svh bg-white lg:grid-cols-2 dark:bg-background">
      <div className="flex flex-col p-6 md:p-10">
        <div className="flex items-center justify-end">
          <div className="flex items-center gap-1">
            <LanguageToggle />
            <ThemeToggle />
          </div>
        </div>
        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-sm space-y-6">
            <div className="-mt-10 flex justify-center pb-10">
              <img src="/images/logo-blue.png" alt="Nexinx" className="h-12 w-auto dark:hidden" />
              <img src="/images/logo.png" alt="Nexinx" className="hidden h-12 w-auto dark:block" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
              <p className="text-sm text-muted-foreground">{subtitle}</p>
            </div>
            {children}
          </div>
        </div>
        <p className="text-center text-xs text-muted-foreground">
          © {YEAR} Nexinx. {t('All rights reserved.')}
        </p>
      </div>

      <div className="relative hidden flex-col justify-between overflow-hidden bg-secondary p-10  lg:flex">
        <div
          className="absolute inset-0 opacity-[0.07] [background-image:radial-gradient(currentColor_1px,transparent_1px)] [background-size:18px_18px]"
          aria-hidden
        />
        <div className="relative">
          <p className="text-sm font-medium opacity-80">{t('Electronic shelf labels, simplified')}</p>
        </div>
        <LabelMock />
        <div className="relative space-y-2">
          <p className="text-2xl font-semibold tracking-tight">{t('Design once. Update every shelf in seconds.')}</p>
          <p className="text-sm opacity-80">
            {t('Manage label templates, store areas and racks for your ePaper display fleet from one place.')}
          </p>
        </div>
      </div>
    </div>
  )
}
