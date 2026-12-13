"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react"
import {
  getZamzamDictionary,
  isRtlLanguage,
  ZAMZAM_LANGUAGES,
  type ZamzamDict,
  type ZamzamLanguage,
} from "@/lib/zamzam-i18n"

const STORAGE_KEY = "zamzam-language"

interface ZamzamLanguageContextValue {
  lang: ZamzamLanguage
  dir: "ltr" | "rtl"
  t: ZamzamDict
  setLang: (lang: ZamzamLanguage) => void
}

const ZamzamLanguageContext = createContext<ZamzamLanguageContextValue>({
  lang: "en",
  dir: "ltr",
  t: getZamzamDictionary("en"),
  setLang: () => {},
})

function readStoredLanguage(): ZamzamLanguage {
  if (typeof window === "undefined") return "en"
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY) as ZamzamLanguage | null
    if (stored && ZAMZAM_LANGUAGES.some((l) => l.code === stored)) return stored
  } catch {
    // ignore storage errors and fall back to English
  }
  return "en"
}

export function ZamzamLanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<ZamzamLanguage>("en")

  useEffect(() => {
    setLangState(readStoredLanguage())
  }, [])

  useEffect(() => {
    const dir = isRtlLanguage(lang) ? "rtl" : "ltr"
    document.documentElement.lang = lang
    document.documentElement.dir = dir
  }, [lang])

  const setLang = useCallback((next: ZamzamLanguage) => {
    setLangState(next)
    try {
      window.localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // ignore storage errors
    }
  }, [])

  const value = useMemo<ZamzamLanguageContextValue>(
    () => ({ lang, dir: isRtlLanguage(lang) ? "rtl" : "ltr", t: getZamzamDictionary(lang), setLang }),
    [lang, setLang],
  )

  return <ZamzamLanguageContext.Provider value={value}>{children}</ZamzamLanguageContext.Provider>
}

export const useZamzamLanguage = () => useContext(ZamzamLanguageContext)

/** English / اردو / العربية switcher (navbar, drawer, topbar). */
export function ZamzamLanguageSwitcher() {
  const { lang, setLang } = useZamzamLanguage()
  return (
    <div className="flex items-center gap-1 rounded-full border border-black/15 bg-black/5 p-1 dark:border-white/25 dark:bg-white/10" role="group" aria-label="Language">
      {ZAMZAM_LANGUAGES.map((l) => (
        <button
          key={l.code}
          type="button"
          onClick={() => setLang(l.code)}
          aria-pressed={lang === l.code}
          title={l.label}
          className={`min-h-11 whitespace-nowrap rounded-full px-2.5 py-2 text-xs font-semibold transition-colors sm:px-3 ${
            lang === l.code
              ? "bg-[#E8C15A] text-black shadow-sm"
              : "text-black/70 hover:text-black dark:text-white/80 dark:hover:text-white"
          }`}
        >
          {l.nativeLabel}
        </button>
      ))}
    </div>
  )
}
