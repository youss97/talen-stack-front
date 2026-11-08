import { Mail } from 'lucide-react';
import { useTranslations } from 'next-intl';

function LinkedinIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={16} height={16} fill="currentColor" className={className}>
      <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 1 1 0-4.124 2.062 2.062 0 0 1 0 4.124zM7.114 20.452H3.558V9h3.556v11.452z" />
    </svg>
  );
}

function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={16} height={16} fill="currentColor" className={className}>
      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.332.014 7.052.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z" />
    </svg>
  );
}

interface FooterLink { label: string; url: string }
interface FooterContent { text?: string; links?: FooterLink[] }
interface ContactInfo { email?: string; linkedin?: string; instagram?: string }

export default function Footer({
  siteName = "TalentStack",
  footer,
  contact,
}: { siteName?: string; footer?: FooterContent; contact?: ContactInfo } = {}) {
  const t = useTranslations('landing.footer');
  const links = (footer?.links || []).filter((l) => l?.label && l?.url);
  return (
    <footer className="bg-gray-900 text-white">
      <div className="landing-container py-12">
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-[var(--color-brand-500)] rounded-lg flex items-center justify-center">
              <span className="text-white font-bold text-sm">{siteName.slice(0, 2).toUpperCase()}</span>
            </div>
            <span className="text-lg font-bold">{siteName}</span>
          </div>

          {links.length > 0 && (
            <nav className="flex flex-wrap items-center justify-center gap-6 text-sm">
              {links.map((link, i) => (
                <a key={i} href={link.url} className="text-gray-400 hover:text-white transition-colors">
                  {link.label}
                </a>
              ))}
            </nav>
          )}

          <div className="flex items-center gap-3">
            {contact?.email && (
              <a
                href={`mailto:${contact.email}`}
                aria-label="Email"
                className="w-9 h-9 bg-gray-800 rounded-lg flex items-center justify-center hover:bg-[var(--color-brand-500)] transition-colors"
              >
                <Mail size={15} strokeWidth={1.8} className="icon-glow text-gray-300" />
              </a>
            )}
            {contact?.linkedin && (
              <a
                href={contact.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="LinkedIn"
                className="w-9 h-9 bg-gray-800 rounded-lg flex items-center justify-center hover:bg-[var(--color-brand-500)] transition-colors"
              >
                <LinkedinIcon className="icon-glow text-gray-300" />
              </a>
            )}
            {contact?.instagram && (
              <a
                href={contact.instagram}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram"
                className="w-9 h-9 bg-gray-800 rounded-lg flex items-center justify-center hover:bg-[var(--color-brand-500)] transition-colors"
              >
                <InstagramIcon className="icon-glow text-gray-300" />
              </a>
            )}
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-gray-800 text-center">
          <p className="text-gray-500 text-sm">
            {footer?.text || t('copyright', { year: new Date().getFullYear() })}
          </p>
        </div>
      </div>
    </footer>
  );
}
