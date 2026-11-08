"use client";
import { Menu, X } from "lucide-react";
import { useState } from 'react';
import { Link } from '@/i18n/navigation';
import { useTranslations } from 'next-intl';
import Button from '@/components/ui/button/Button';
import LanguageSwitcher from '@/components/header/LanguageSwitcher';
import { motion } from 'framer-motion';

export default function Navbar({ logoUrl, siteName = "TALOPSIA" }: { logoUrl?: string; siteName?: string } = {}) {
  const t = useTranslations("landing.navbar");
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const navLinks = [
    { href: "#features", label: t("features") },
    { href: "#stats", label: t("stats") },
    { href: "#testimonials", label: t("testimonials") },
    { href: "#contact", label: t("contact") },
  ];

  return (
    <motion.nav
      initial={{ y: -60, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.5, ease: "easeOut" }}
      className="fixed top-0 w-full bg-white border-b border-gray-200 shadow-sm z-50"
    >
      <div className="landing-container">
        <div className="flex justify-between items-center h-[72px]">
          {/* Logo */}
          <div className="flex items-center">
            <Link href="/" className="flex items-center gap-2.5">
              {logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={logoUrl} alt={siteName} className="h-9 max-w-[160px] object-contain" />
              ) : (
                <>
                  <div className="w-9 h-9 bg-[var(--color-brand-500)] rounded-xl shadow-sm flex items-center justify-center">
                    <span className="text-white font-bold text-sm">{siteName.slice(0, 2).toUpperCase()}</span>
                  </div>
                  <span className="text-xl font-bold tracking-tight text-gray-900">{siteName}</span>
                </>
              )}
            </Link>
          </div>

          {/* Navigation Desktop */}
          <div className="hidden md:flex items-center gap-8">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="group relative text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors"
              >
                {link.label}
                <span className="absolute -bottom-1.5 left-0 h-0.5 w-0 bg-[var(--color-brand-500)] transition-all duration-200 group-hover:w-full" />
              </Link>
            ))}
          </div>

          {/* CTA Buttons */}
          <div className="hidden md:flex items-center gap-4">
            <LanguageSwitcher />
            <div className="h-6 w-px bg-gray-200" />
            <Link href="/signin" className="text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors">
              {t("signIn")}
            </Link>
            <Link href="/signin">
              <Button size="sm" className="shadow-sm">{t("start")}</Button>
            </Link>
          </div>

          {/* Mobile menu button */}
          <div className="md:hidden flex items-center gap-2">
            <LanguageSwitcher />
            <button
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="text-gray-600 hover:text-[var(--color-brand-500)] focus:outline-none"
            >
              {isMenuOpen ? (
                <X size={24} strokeWidth={1.8} className="icon-glow" />
              ) : (
                <Menu size={24} strokeWidth={1.8} className="icon-glow" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile menu */}
        {isMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className="md:hidden"
          >
            <div className="px-2 pt-2 pb-3 space-y-1 bg-white border-t border-gray-100">
              {navLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="block px-3 py-2 text-gray-600 hover:text-[var(--color-brand-500)]"
                >
                  {link.label}
                </Link>
              ))}
              <div className="flex flex-col space-y-2 px-3 pt-4">
                <Link href="/signin">
                  <Button variant="outline" size="sm" className="w-full">{t("signIn")}</Button>
                </Link>
                <Link href="/signin">
                  <Button size="sm" className="w-full">{t("start")}</Button>
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </div>
    </motion.nav>
  );
}
