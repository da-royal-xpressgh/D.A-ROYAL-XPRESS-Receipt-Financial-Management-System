/**
 * D.A ROYAL XPRESS - Dedicated Company Knowledge Base
 * 
 * Standalone, immutable corporate knowledge profile available independently
 * of the live financial analytics database or server status.
 */

export interface CompanyKnowledgeProfile {
  businessName: string;
  location: string;
  phoneContacts: string[];
  emailAddresses: string[];
  officialWebsite: string;
  tagline: string;
  motto: string;
  corporateStatement: string;
  brandStatement: string;
  founder: string;
  founderTitle: string;
  services: string[];
  masterclassCourses: Array<{
    name: string;
    levels: string[];
    description: string;
  }>;
}

export const OFFICIAL_KNOWLEDGE_PROFILE: CompanyKnowledgeProfile = {
  businessName: 'D.A ROYAL XPRESS',
  location: 'Accra – Abeka, Ghana.',
  phoneContacts: ['+233 245 929 496', '+233 241 327 771'],
  emailAddresses: ['amponsahd9@gmail.com', 'daroyalxpressgh@gmail.com'],
  officialWebsite: 'https://d-a-royal-xpress-technology-innovation-96646078177.europe-west2.run.app',
  tagline: 'DESIGN • BRAND • PRINT • INNOVATE',
  motto: 'Learn • Build • Innovate',
  corporateStatement: 'Empowering Minds Through Technology, Innovation, and Practical Digital Skills.',
  brandStatement: 'Transforming Ideas into Digital Solutions for a Smarter Future.',
  founder: 'Amponsah Dennis, MIT',
  founderTitle: 'Founder & Lead AI Trainer',
  services: [
    'Graphic Design & Corporate Branding (Identity, Packaging, Signage, Editorial)',
    'High-Resolution Commercial & Large-Format Printing',
    'Customized Framed Plaques, Memorial & Corporate Awards',
    'AI & Technology Professional Training & Enterprise Masterclasses',
    'Full-Stack Web, Mobile & Enterprise Cloud Software Engineering',
  ],
  masterclassCourses: [
    {
      name: 'AI Mobile Apps Masterclass',
      levels: ['Beginner Level', 'Intermediate Level', 'Advanced Level'],
      description: 'Practical mobile application engineering using modern AI tools, prompt architecture, and full-stack development.',
    },
    {
      name: 'Master AI Tools & Platforms',
      levels: ['Advanced Level'],
      description: 'Comprehensive mastery of leading generative AI platforms, enterprise automation workflows, and productivity pipelines.',
    },
    {
      name: 'Corporate ICT & AI Productivity Training',
      levels: ['Executive / Team Level'],
      description: 'Custom corporate training tailored for organizational digital transformation and productivity.',
    },
    {
      name: 'International AI Consulting & Digital Transformation',
      levels: ['Professional / Enterprise Level'],
      description: 'Strategic advisory and technological modernization consulting for international clients.',
    },
  ],
};

/**
 * Checks whether a query is asking for general company knowledge
 * (available 100% offline without live financial server access).
 */
export function isCompanyKnowledgeQuery(rawQuery: string): boolean {
  const q = rawQuery.toLowerCase();
  
  // Specific financial records queries require the live server:
  const isFinancialDataQuery =
    (q.includes('how much') || q.includes('balance') || q.includes('revenue') || q.includes('profit') || q.includes('debt') || q.includes('who owes') || q.includes('recent order') || q.includes('recent transaction') || q.includes('audit log')) &&
    !q.includes('what are the official contact') &&
    !q.includes('what is the website') &&
    !q.includes('contact number') &&
    !q.includes('email');

  if (isFinancialDataQuery) {
    return false;
  }

  return (
    q.includes('contact') ||
    q.includes('phone') ||
    q.includes('whatsapp') ||
    q.includes('call') ||
    q.includes('number') ||
    q.includes('email') ||
    q.includes('mail') ||
    q.includes('website') ||
    q.includes('site') ||
    q.includes('url') ||
    q.includes('location') ||
    q.includes('address') ||
    q.includes('abeka') ||
    q.includes('accra') ||
    q.includes('ghana') ||
    q.includes('where are you') ||
    q.includes('tagline') ||
    q.includes('motto') ||
    q.includes('slogan') ||
    q.includes('founder') ||
    q.includes('dennis') ||
    q.includes('trainer') ||
    q.includes('course') ||
    q.includes('masterclass') ||
    q.includes('training') ||
    q.includes('class') ||
    q.includes('learn ai') ||
    q.includes('services') ||
    q.includes('what do you do') ||
    q.includes('what does d.a royal') ||
    q.includes('about') ||
    q.includes('who is') ||
    q.includes('who are you') ||
    q.includes('receipt terms') ||
    q.includes('how to issue')
  );
}

/**
 * Returns the exact verified response from the Company Knowledge Base.
 */
export function getCompanyKnowledgeResponse(rawQuery: string): string | null {
  const q = rawQuery.toLowerCase();

  // 1. Contact details / Location / Website / Email
  if (
    q.includes('contact') ||
    q.includes('phone') ||
    q.includes('whatsapp') ||
    q.includes('call') ||
    (q.includes('email') && (q.includes('what') || q.includes('official') || q.includes('give') || q.includes('address'))) ||
    (q.includes('website') && (q.includes('what') || q.includes('official') || q.includes('url') || q.includes('link'))) ||
    (q.includes('location') && (q.includes('where') || q.includes('office') || q.includes('address')))
  ) {
    return `Here are the official contact details for **D.A ROYAL XPRESS**:

**Location:** ${OFFICIAL_KNOWLEDGE_PROFILE.location}

**Phone/WhatsApp:**
${OFFICIAL_KNOWLEDGE_PROFILE.phoneContacts[0]}
${OFFICIAL_KNOWLEDGE_PROFILE.phoneContacts[1]}

**Email:**
${OFFICIAL_KNOWLEDGE_PROFILE.emailAddresses[0]}
${OFFICIAL_KNOWLEDGE_PROFILE.emailAddresses[1]}

**Official Website:**
${OFFICIAL_KNOWLEDGE_PROFILE.officialWebsite}

**${OFFICIAL_KNOWLEDGE_PROFILE.tagline}**

*${OFFICIAL_KNOWLEDGE_PROFILE.motto}*`;
  }

  // 2. Location & Address specifically
  if (q.includes('location') || q.includes('where are you') || q.includes('address') || q.includes('office')) {
    return `**D.A ROYAL XPRESS Physical Location:**
${OFFICIAL_KNOWLEDGE_PROFILE.location} (Greater Accra Region, Ghana)

**Inquiries & Appointments:**
- Phone/WhatsApp: ${OFFICIAL_KNOWLEDGE_PROFILE.phoneContacts[0]} / ${OFFICIAL_KNOWLEDGE_PROFILE.phoneContacts[1]}
- Email: ${OFFICIAL_KNOWLEDGE_PROFILE.emailAddresses[0]} / ${OFFICIAL_KNOWLEDGE_PROFILE.emailAddresses[1]}
- Official Portal: ${OFFICIAL_KNOWLEDGE_PROFILE.officialWebsite}`;
  }

  // 3. Website inquiry specifically
  if (q.includes('website') || q.includes('url') || q.includes('portal') || q.includes('online')) {
    return `**Official D.A ROYAL XPRESS Web Portal:**
${OFFICIAL_KNOWLEDGE_PROFILE.officialWebsite}

*Note: For security and verified authenticity, always access the system through this official Cloud portal.*`;
  }

  // 4. Founder & Leadership
  if (q.includes('founder') || q.includes('dennis') || q.includes('leader') || q.includes('who started') || q.includes('trainer')) {
    return `**D.A ROYAL XPRESS Leadership:**

- **Founder & Lead AI Trainer:** ${OFFICIAL_KNOWLEDGE_PROFILE.founder}
- **Role:** ${OFFICIAL_KNOWLEDGE_PROFILE.founderTitle}
- **Location:** ${OFFICIAL_KNOWLEDGE_PROFILE.location}
- **Corporate Motto:** ${OFFICIAL_KNOWLEDGE_PROFILE.motto}
- **Corporate Statement:** "${OFFICIAL_KNOWLEDGE_PROFILE.corporateStatement}"
- **Contact:** ${OFFICIAL_KNOWLEDGE_PROFILE.phoneContacts[0]} | ${OFFICIAL_KNOWLEDGE_PROFILE.emailAddresses[0]}`;
  }

  // 5. Training Masterclasses & Courses
  if (q.includes('course') || q.includes('masterclass') || q.includes('training') || q.includes('learn ai')) {
    return `**D.A ROYAL XPRESS Official AI & Technology Training Masterclasses:**

1. **AI Mobile Apps Masterclass**
   - Available Levels:
     • Beginner Level (Foundational app architecture & prompt engineering)
     • Intermediate Level (State management, APIs & reactive frameworks)
     • Advanced Level (Production multi-platform deployment & AI agent orchestration)

2. **Master AI Tools & Platforms**
   - Available Level:
     • Advanced Level (Enterprise generative AI workflows & system integration)

3. **Corporate ICT & AI Productivity Training**
   - Tailored executive packages for companies and institutions.

4. **International AI Consulting & Digital Transformation**
   - High-level advisory for cross-border and regional technology implementations.

*Lead Trainer: ${OFFICIAL_KNOWLEDGE_PROFILE.founder}*
*To enroll or issue a verified course receipt, navigate to the **Services Catalogue** or **Issue Receipt** workstation.*`;
  }

  // 6. Services & Products offered
  if (q.includes('services') || q.includes('what do you do') || q.includes('offer') || q.includes('products') || q.includes('what does')) {
    return `**D.A ROYAL XPRESS Core Services:**

1. **Graphic Design & Corporate Identity:**
   Brand identities, logos, brochures, letterheads, annual reports, premium packaging design.

2. **Commercial & Large-Format Printing:**
   High-definition offset printing, banners, flyers, posters, branded business collateral.

3. **Framed Plaques & Recognition Awards:**
   Custom laser-engraved corporate milestones, memorial plaques, and luxury framed awards.

4. **AI & Technology Training Masterclasses:**
   Hands-on training in AI mobile app development and modern generative AI platforms.

5. **Enterprise Software & Cloud Engineering:**
   Custom receipting, inventory, financial accounting, and workflow automation systems.

**Tagline:** ${OFFICIAL_KNOWLEDGE_PROFILE.tagline}
**Motto:** ${OFFICIAL_KNOWLEDGE_PROFILE.motto}`;
  }

  // 7. Company Tagline & Motto
  if (q.includes('tagline') || q.includes('motto') || q.includes('slogan')) {
    return `**D.A ROYAL XPRESS Identity:**

- **Tagline:** ${OFFICIAL_KNOWLEDGE_PROFILE.tagline}
- **Motto:** ${OFFICIAL_KNOWLEDGE_PROFILE.motto}
- **Corporate Statement:** "${OFFICIAL_KNOWLEDGE_PROFILE.corporateStatement}"
- **Brand Statement:** "${OFFICIAL_KNOWLEDGE_PROFILE.brandStatement}"`;
  }

  // 8. General about / overview
  if (q.includes('who are you') || q.includes('about') || q.includes('what is d.a royal')) {
    return `**D.A ROYAL XPRESS** is a premier technology, design, and innovation firm located in **${OFFICIAL_KNOWLEDGE_PROFILE.location}**.

- **Core Pillars:** ${OFFICIAL_KNOWLEDGE_PROFILE.tagline}
- **Corporate Motto:** ${OFFICIAL_KNOWLEDGE_PROFILE.motto}
- **Founder & Lead AI Trainer:** ${OFFICIAL_KNOWLEDGE_PROFILE.founder}
- **Official Web Portal:** ${OFFICIAL_KNOWLEDGE_PROFILE.officialWebsite}
- **Direct Contacts:** ${OFFICIAL_KNOWLEDGE_PROFILE.phoneContacts.join(' / ')}
- **Corporate Emails:** ${OFFICIAL_KNOWLEDGE_PROFILE.emailAddresses.join(' / ')}

I am the **D.A ROYAL XPRESS AI Business Assistant**, ready to help you with company knowledge, service orders, receipts, customer records, and financial intelligence.`;
  }

  return null;
}
