/**
 * Official Company Information for D.A ROYAL XPRESS
 * Note: Previous address (www.daroyalenterprise.com) is permanently removed.
 * Official active URL: https://d-a-royal-xpress-technology-innovation-96646078177.europe-west2.run.app
 */

export const OFFICIAL_COMPANY_INFO = {
  companyName: 'D.A ROYAL XPRESS',
  tagline: 'DESIGN • BRAND • PRINT • INNOVATE',
  motto: 'Learn • Build • Innovate',
  corporateStatement: 'Empowering Minds Through Technology, Innovation, and Practical Digital Skills.',
  brandStatement: 'Transforming Ideas into Digital Solutions for a Smarter Future.',
  location: 'Accra – Abeka, Ghana',
  address: 'Accra – Abeka, Greater Accra Region, Ghana',
  website: 'https://d-a-royal-xpress-technology-innovation-96646078177.europe-west2.run.app',
  email: 'amponsahd9@gmail.com',
  phoneNumbers: ['+233 24 592 9496', '+233 24 132 7771'],
  founder: 'Amponsah Dennis, MIT',
  founderTitle: 'Founder & Lead AI Trainer',
  colors: {
    darkCharcoal: '#12151B',
    charcoalLight: '#1C222D',
    royalGold: '#D4AF37',
    goldLight: '#F3C644',
    goldDark: '#A88720',
    pureWhite: '#FFFFFF',
    slateMuted: '#94A3B8',
  },
  supportedCurrencies: ['GHS', 'USD', 'GBP', 'EUR', 'NGN'],
  currencySymbols: {
    GHS: 'GH₵',
    USD: '$',
    GBP: '£',
    EUR: '€',
    NGN: '₦',
  } as Record<string, string>,
  currencyNames: {
    GHS: 'Ghana Cedi (GH₵)',
    USD: 'US Dollar ($)',
    GBP: 'British Pound (£)',
    EUR: 'Euro (€)',
    NGN: 'Nigerian Naira (₦)',
  } as Record<string, string>,
};

export const DEFAULT_RECEIPT_TERMS = 
`1. OFFICIAL RECEIPT: Valid proof of payment for services rendered or products supplied by D.A ROYAL XPRESS.
2. INSTALMENTS & DEPOSITS: Deposits secure project scheduling and production queues. All deposits are recognized strictly against this transaction reference.
3. RELEASES & DELIVERABLES: Complete final deliverable files, production prints, framed plaques, or source code builds are released upon 100% full settlement of balance.
4. VALIDATION: Any alteration, correction, or reprint is tracked via authenticated audit logs. For queries, contact +233 24 592 9496.`;

// High-fidelity scalable brand logo SVG (Golden Crown & Royal Monogram crest)
export const DEFAULT_BRAND_LOGO_SVG = `data:image/svg+xml;utf8,${encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 120" width="400" height="120">
  <defs>
    <linearGradient id="goldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FFF2A3" />
      <stop offset="35%" stop-color="#D4AF37" />
      <stop offset="70%" stop-color="#AA8214" />
      <stop offset="100%" stop-color="#F3C644" />
    </linearGradient>
    <linearGradient id="crestDark" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#1E232E" />
      <stop offset="100%" stop-color="#0E1117" />
    </linearGradient>
  </defs>
  <!-- Emblem Shield -->
  <g transform="translate(10, 10)">
    <polygon points="50,0 95,25 95,75 50,100 5,75 5,25" fill="url(#crestDark)" stroke="url(#goldGrad)" stroke-width="2.5" />
    <!-- Crown -->
    <path d="M 28 42 L 35 22 L 50 34 L 65 22 L 72 42 Z" fill="url(#goldGrad)" />
    <!-- Center Monogram D.A -->
    <text x="50" y="68" font-family="'Cinzel', Georgia, serif" font-size="22" font-weight="bold" fill="url(#goldGrad)" text-anchor="middle" letter-spacing="1">D·A</text>
    <circle cx="50" cy="20" r="3" fill="#FFF2A3" />
    <circle cx="35" cy="22" r="2.5" fill="#FFF2A3" />
    <circle cx="65" cy="22" r="2.5" fill="#FFF2A3" />
  </g>
  <!-- Brand Text -->
  <g transform="translate(125, 20)">
    <text x="0" y="32" font-family="'Cinzel', Georgia, serif" font-size="28" font-weight="800" fill="url(#goldGrad)" letter-spacing="3">D.A ROYAL XPRESS</text>
    <text x="2" y="54" font-family="'Plus Jakarta Sans', sans-serif" font-size="10.5" font-weight="700" fill="#E2E8F0" letter-spacing="3.5">DESIGN • BRAND • PRINT • INNOVATE</text>
    <text x="2" y="70" font-family="'Plus Jakarta Sans', sans-serif" font-size="9" font-weight="500" fill="#94A3B8" letter-spacing="1.5">Learn • Build • Innovate</text>
  </g>
</svg>
`)}`;
