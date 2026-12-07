import { useState, type FormEvent } from 'react'
import { ArrowRight, ArrowUp, Check, Globe, List, X } from '@phosphor-icons/react'

export type Ctx = { t: (k: string) => string; list: <T,>(k: string) => T[] }
type Tier = { name: string; desc: string; priceMonthly: string; priceYearly: string; period: string; features: string[]; cta: string }

export function LeadForm({ t, email, setEmail, error, sent, submit, id, label }: Ctx & {
  email: string; setEmail: (v: string) => void; error: string; sent: boolean; submit: (e: FormEvent) => void; id: string; label: string
}) {
  return (
    <form onSubmit={submit} className="flex max-w-lg flex-col gap-2 sm:flex-row" noValidate>
      <label className="sr-only" htmlFor={id}>{t('form.label')}</label>
      <input id={id} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t('form.placeholder')}
        className="w-full rounded-[var(--radius)] border border-line bg-panel px-4 py-3 text-sm text-ink placeholder:text-muted/70 focus:border-accent focus:outline-none" />
      <button type="submit" className="whitespace-nowrap rounded-[var(--radius)] bg-accent px-5 py-3 text-sm font-semibold text-onaccent">{label}</button>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {sent && <p className="text-sm text-emerald-700">{t('form.success')}</p>}
    </form>
  )
}

export function useLead(t: (k: string) => string) {
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const v = email.trim()
    if (!v) { setError(t('form.errorRequired')); return }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) { setError(t('form.errorEmail')); return }
    setError(''); setSent(true)
  }
  return { email, setEmail, error, sent, submit }
}

export function Header({ t, lang, setLang, brand, nav }: Ctx & { lang: string; setLang: (l: 'en' | 'ar') => void; brand: string; nav: { href: string; label: string }[] }) {
  const [open, setOpen] = useState(false)
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center px-5 py-3.5">
        <a href="#top" className="font-display text-xl font-semibold tracking-tight text-ink">{brand}</a>
        <nav className="mx-auto hidden gap-7 text-sm text-muted md:flex">
          {nav.map((n) => <a key={n.href} href={n.href} className="hover:text-ink">{n.label}</a>)}
        </nav>
        <div className="ms-auto flex items-center gap-3 md:ms-0">
          <button type="button" onClick={() => setLang(lang === 'en' ? 'ar' : 'en')} className="flex items-center gap-1.5 text-xs text-muted hover:text-ink">
            <Globe size={14} /> {t('nav.lang')}
          </button>
          <a href="#start" className="hidden rounded-[var(--radius)] bg-ink px-4 py-2 text-sm font-medium text-paper md:inline-block">{t('nav.cta')}</a>
          <button type="button" onClick={() => setOpen(!open)} aria-label={t('nav.menu')} className="text-ink md:hidden">{open ? <X size={20} /> : <List size={20} />}</button>
        </div>
      </div>
      {open && (
        <div className="border-t border-line px-5 py-4 md:hidden">
          <div className="flex flex-col gap-3 text-sm">
            {nav.map((n) => <a key={n.href} href={n.href} onClick={() => setOpen(false)} className="text-muted">{n.label}</a>)}
            <a href="#start" onClick={() => setOpen(false)} className="rounded-[var(--radius)] bg-ink px-4 py-2 text-center text-paper">{t('nav.cta')}</a>
          </div>
        </div>
      )}
    </header>
  )
}

export function Pricing({ t, list }: Ctx) {
  const [yearly, setYearly] = useState(false)
  const tiers = list<Tier>('pricing.tiers')
  return (
    <section id="pricing" className="border-y border-line bg-panel py-16 lg:py-20">
      <div className="mx-auto max-w-6xl px-5">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">{t('pricing.eyebrow')}</p>
            <h2 className="mt-3 font-display text-3xl font-semibold text-ink sm:text-4xl">{t('pricing.title')}</h2>
            <p className="mt-2 text-muted">{t('pricing.subtitle')}</p>
          </div>
          <div className="flex items-center gap-1 rounded-[var(--radius)] border border-line p-1 text-xs">
            <button type="button" onClick={() => setYearly(false)} className={`rounded-[var(--radius)] px-3 py-1.5 ${!yearly ? 'bg-ink text-paper' : 'text-muted'}`}>{t('pricing.monthly')}</button>
            <button type="button" onClick={() => setYearly(true)} className={`rounded-[var(--radius)] px-3 py-1.5 ${yearly ? 'bg-ink text-paper' : 'text-muted'}`}>{t('pricing.yearly')} · {t('pricing.yearlyNote')}</button>
          </div>
        </div>
        <div className="mt-9 grid gap-5 lg:grid-cols-3">
          {tiers.map((tier, i) => (
            <div key={tier.name} className={`rounded-[var(--radius)] bg-paper p-6 ${i === 1 ? 'ring-2 ring-accent' : 'border border-line'}`}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-lg font-semibold text-ink">{tier.name}</h3>
                {i === 1 && <span className="rounded-[var(--radius)] bg-accent/10 px-2 py-0.5 text-[10px] font-medium text-accent">{t('pricing.popular')}</span>}
              </div>
              <p className="mt-1 text-sm text-muted">{tier.desc}</p>
              <p className="mt-4 font-display text-3xl font-semibold text-ink">{yearly ? tier.priceYearly : tier.priceMonthly}</p>
              <p className="text-[11px] uppercase tracking-wide text-muted">{tier.period}</p>
              <ul className="mt-4 space-y-2 text-sm text-ink/85">
                {tier.features.map((f) => <li key={f} className="flex gap-2"><Check size={16} className="mt-0.5 shrink-0 text-accent" />{f}</li>)}
              </ul>
              <a href="#start" className={`mt-5 block rounded-[var(--radius)] px-4 py-2.5 text-center text-sm font-semibold ${i === 1 ? 'bg-accent text-onaccent' : 'border border-line text-ink hover:border-accent'}`}>{tier.cta}</a>
            </div>
          ))}
        </div>
        <p className="mt-4 text-[11px] text-muted">{t('pricing.note')}</p>
      </div>
    </section>
  )
}

export function Faq({ t, list }: Ctx) {
  const faqs = list<{ q: string; a: string }>('faq.items')
  return (
    <section id="faq" className="py-16 lg:py-20">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 lg:grid-cols-[0.8fr_1.2fr]">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">{t('faq.eyebrow')}</p>
          <h2 className="mt-3 font-display text-3xl font-semibold text-ink sm:text-4xl">{t('faq.title')}</h2>
        </div>
        <div className="divide-y divide-line border-y border-line">
          {faqs.map((f) => (
            <details key={f.q} className="group py-4">
              <summary className="flex cursor-pointer list-none items-start justify-between gap-4 font-medium text-ink">
                {f.q}<span className="text-accent transition group-open:rotate-45">+</span>
              </summary>
              <p className="mt-2 text-sm leading-relaxed text-muted">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}

export function FinalCta({ t, lead, photo }: Ctx & { lead: ReturnType<typeof useLead>; photo: string }) {
  return (
    <section id="start" className="border-t border-line bg-ink py-16 text-paper lg:py-20">
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 lg:grid-cols-2">
        <div>
          <h2 className="font-display text-3xl font-semibold sm:text-4xl">{t('final.title')}</h2>
          <p className="mt-3 text-paper/75">{t('final.text')}</p>
          <div className="mt-6"><LeadForm t={t} list={() => []} email={lead.email} setEmail={lead.setEmail} error={lead.error} sent={lead.sent} submit={lead.submit} id="email-final" label={t('final.cta')} /></div>
          <p className="mt-2 text-xs text-paper/60">{t('final.note')}</p>
        </div>
        <img src={`/photos/${photo}`} alt={t('final.photoAlt')} className="h-64 w-full rounded-[var(--radius)] object-cover" loading="lazy" />
      </div>
    </section>
  )
}

export function SiteFooter({ t, brand, onLegal }: Ctx & { brand: string; onLegal: (k: 'privacy' | 'terms') => void }) {
  return (
    <footer className="bg-paper py-12">
      <div className="mx-auto grid max-w-6xl gap-8 px-5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="lg:col-span-2">
          <p className="font-display text-xl font-semibold text-ink">{brand}</p>
          <p className="mt-2 max-w-sm text-sm text-muted">{t('footer.tagline')}</p>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-[0.16em] text-muted">{t('footer.product')}</p>
          <ul className="mt-3 space-y-2 text-sm text-ink/80">
            <li><a href="#features" className="hover:text-accent">{t('nav.features')}</a></li>
            <li><a href="#pricing" className="hover:text-accent">{t('nav.pricing')}</a></li>
            <li><a href="#faq" className="hover:text-accent">{t('nav.faq')}</a></li>
          </ul>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-[0.16em] text-muted">{t('footer.company')}</p>
          <ul className="mt-3 space-y-2 text-sm text-ink/80">
            <li><button type="button" onClick={() => onLegal('privacy')} className="hover:text-accent">{t('footer.privacy')}</button></li>
            <li><button type="button" onClick={() => onLegal('terms')} className="hover:text-accent">{t('footer.terms')}</button></li>
            <li><a href="#top" className="inline-flex items-center gap-1 hover:text-accent"><ArrowUp size={13} />{t('misc.backTop')}</a></li>
          </ul>
        </div>
      </div>
      <p className="mx-auto mt-10 max-w-6xl border-t border-line px-5 pt-5 text-[11px] text-muted">© 2026 {brand} · {t('footer.rights')} · {t('misc.demo')}</p>
    </footer>
  )
}

export function LegalDialog({ t, legal, onClose }: Ctx & { legal: '' | 'privacy' | 'terms'; onClose: () => void }) {
  if (!legal) return null
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/60 p-4" role="dialog" aria-modal="true">
      <div className="max-h-[80vh] w-full max-w-lg overflow-auto rounded-[var(--radius)] bg-paper p-6">
        <div className="flex items-start justify-between">
          <h3 className="font-display text-xl font-semibold text-ink">{legal === 'privacy' ? t('footer.privacy') : t('footer.terms')}</h3>
          <button type="button" onClick={onClose} aria-label={t('nav.close')} className="text-ink"><X size={18} /></button>
        </div>
        <p className="mt-4 text-sm leading-relaxed text-muted">{legal === 'privacy' ? t('footer.privacyText') : t('footer.termsText')}</p>
      </div>
    </div>
  )
}

export function CookieBar({ t, onClose }: Ctx & { onClose: (choice: string) => void }) {
  return (
    <div className="fixed inset-x-3 bottom-3 z-50 mx-auto flex max-w-2xl flex-col gap-3 rounded-[var(--radius)] border border-line bg-paper p-4 text-sm shadow-lg sm:flex-row sm:items-center">
      <p className="flex-1 text-muted">{t('cookie.text')}</p>
      <div className="flex gap-2">
        <button type="button" onClick={() => onClose('accepted')} className="rounded-[var(--radius)] bg-accent px-4 py-2 text-xs font-semibold text-onaccent">{t('cookie.accept')}</button>
        <button type="button" onClick={() => onClose('declined')} className="rounded-[var(--radius)] border border-line px-4 py-2 text-xs text-muted">{t('cookie.decline')}</button>
      </div>
    </div>
  )
}

export function ArrowLink({ label, href }: { label: string; href: string }) {
  return (
    <a href={href} className="inline-flex items-center gap-2 text-sm font-semibold text-accent">
      {label} <ArrowRight size={15} className="rtl:rotate-180" />
    </a>
  )
}
