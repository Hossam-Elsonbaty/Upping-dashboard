"use client";
import { useLanguage } from "../providers";
export function useToolText() {
  const { locale } = useLanguage();
  return (en: string, ar: string) => locale === "ar" ? ar : en;
}

