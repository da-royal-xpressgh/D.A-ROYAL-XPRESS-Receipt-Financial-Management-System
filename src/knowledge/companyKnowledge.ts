/**
 * D.A ROYAL XPRESS - Structured AI Assistant Knowledge Base & Intent Router
 *
 * Organized strictly into four distinct knowledge categories:
 *   A. Company Information
 *   B. Training Programmes
 *   C. Products and Services
 *   D. Business Operations (live database records)
 */

export type KnowledgeCategory =
  | 'A_COMPANY'
  | 'B_TRAINING'
  | 'C_SERVICES'
  | 'D_OPERATIONS';

export type AssistantSubIntent =
  | 'company_profile'
  | 'company_contact'
  | 'company_leadership'
  | 'company_identity'
  | 'training_programme_overview'
  | 'training_curriculum'
  | 'training_outcomes'
  | 'training_audience'
  | 'training_delivery'
  | 'training_comparison'
  | 'training_pricing'
  | 'training_unverified_logistics'
  | 'services_catalogue'
  | 'business_operations'
  | 'general_workspace';

export type TrainingProgrammeKey =
  | 'master_ai_tools'
  | 'ai_mobile_apps'
  | 'corporate_ict'
  | 'ai_consulting'
  | 'all';

export interface ChatHistoryTurn {
  role: string;
  text: string;
}

export interface ClassifiedIntent {
  category: KnowledgeCategory;
  subIntent: AssistantSubIntent;
  programmeKey: TrainingProgrammeKey;
  mentionsCompare: boolean;
  asksForContactOrEnroll: boolean;
}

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
  background: string;
  services: string[];
  masterclassCourses: Array<{
    name: string;
    levels: string[];
    description: string;
  }>;
}

// ============================================================================
// CATEGORY A: COMPANY INFORMATION
// ============================================================================
export const COMPANY_INFORMATION = {
  businessName: 'D.A ROYAL XPRESS',
  location: 'Accra – Abeka, Greater Accra Region, Ghana',
  phoneContacts: ['+233 245 929 496', '+233 241 327 771'],
  emailAddresses: ['amponsahd9@gmail.com', 'daroyalxpressgh@gmail.com'],
  officialWebsite:
    'https://d-a-royal-xpress-technology-innovation-96646078177.europe-west2.run.app',
  tagline: 'DESIGN • BRAND • PRINT • INNOVATE',
  motto: 'Learn • Build • Innovate',
  corporateStatement:
    'Empowering Minds Through Technology, Innovation, and Practical Digital Skills.',
  brandStatement:
    'Transforming Ideas into Digital Solutions for a Smarter Future.',
  founder: 'Amponsah Dennis, MIT',
  founderTitle: 'Founder & Lead AI Trainer',
  background:
    'D.A ROYAL XPRESS is a technology, creative design, printing, software engineering, and practical AI education enterprise based in Accra – Abeka, Ghana.',
} as const;

// ============================================================================
// CATEGORY B: TRAINING PROGRAMMES
// ============================================================================
export const MASTER_AI_TOOLS_PROGRAMME = {
  key: 'master_ai_tools' as const,
  name: 'Master AI Tools and Platforms',
  catalogueNames: ['Master AI Tools & Platforms', 'Master AI Tools & Platforms – Advanced Level'],
  provider: 'D.A ROYAL XPRESS',
  focus:
    'Practical training in modern Artificial Intelligence tools and platforms, helping participants understand, use and apply AI technologies in education, business, productivity, creativity and everyday professional activities.',
  coreLearningAreas: [
    'Introduction to Artificial Intelligence and AI fundamentals.',
    'Understanding modern AI tools and platforms.',
    'Professional AI prompting and prompt engineering.',
    'Using AI for content creation and productivity.',
    'AI-powered visual and creative content generation.',
    'Applying AI in education and learning.',
    'Applying AI in business and professional activities.',
    'AI-powered automation and workflow improvement.',
    'Building smart solutions without traditional coding.',
    'Solving real-world problems using AI tools.',
    'Understanding the opportunities and challenges of AI.',
    'Developing practical digital skills for the future of work.',
  ],
  practicalApproach:
    'The programme emphasizes practical demonstrations, guided exercises, real-world applications and hands-on use of modern AI tools.',
  deliveryPlatforms: ['Zoom', 'Google Meet', 'Microsoft Teams'],
  deliverySummary:
    'The programme can be delivered via online learning platforms including Zoom, Google Meet, and Microsoft Teams.',
  learningOutcomes: [
    'Understand essential AI concepts.',
    'Select suitable AI tools for different tasks.',
    'Write effective AI prompts.',
    'Generate useful text and creative content.',
    'Improve productivity using AI.',
    'Apply AI to educational and business activities.',
    'Explore AI automation and no-code solutions.',
    'Use AI to address practical challenges.',
  ],
  targetAudience: [
    'Students.',
    'Teachers and educators.',
    'Business owners and entrepreneurs.',
    'Professionals.',
    'Content creators.',
    'Beginners interested in AI.',
    'Individuals seeking practical digital and AI skills.',
  ],
  unverifiedFieldsPolicy:
    'Do NOT invent cohort start dates, current enrollment status, training duration, admission deadlines, or certificate details. Only cite verified fees or records from the database if available; otherwise clearly state that those operational details require confirmation from D.A ROYAL XPRESS.',
} as const;

export const AI_MOBILE_APP_MASTERCLASS = {
  key: 'ai_mobile_apps' as const,
  name: 'AI Mobile App Masterclass',
  catalogueNames: [
    'AI Mobile Apps Masterclass – Beginner Level',
    'AI Mobile Apps Masterclass – Intermediate Level',
    'AI Mobile Apps Masterclass – Advanced Level',
  ],
  provider: 'D.A ROYAL XPRESS',
  levels: ['Beginner Level', 'Intermediate Level', 'Advanced Level'],
  focus:
    'Hands-on software engineering and mobile app creation training focused on designing, coding, integrating APIs/AI features, and deploying real mobile applications across progressive skill tiers.',
  learningProgression: [
    'Beginner Level: Foundational app architecture, UI layouts, and AI-assisted mobile prototyping.',
    'Intermediate Level: Application state management, backend API integration, authentication, and interactive data workflows.',
    'Advanced Level: Production-grade cross-platform architecture, AI agent orchestration, cloud deployment, and release optimization.',
  ],
  targetAudience: [
    'Aspiring mobile application developers',
    'Technology students and beginners learning app engineering',
    'Software builders seeking to integrate AI workflows into mobile apps',
    'Entrepreneurs building mobile software products',
  ],
} as const;

export const OTHER_TRAINING_PROGRAMMES = [
  {
    key: 'corporate_ict' as const,
    name: 'Corporate ICT & AI Productivity Training',
    provider: 'D.A ROYAL XPRESS',
    levels: ['Executive / Team Level'],
    focus:
      'Tailored institutional and team workshops helping organizations adopt practical ICT and AI productivity workflows.',
  },
  {
    key: 'ai_consulting' as const,
    name: 'International AI Consulting & Digital Transformation',
    provider: 'D.A ROYAL XPRESS',
    levels: ['Professional / Enterprise Level'],
    focus:
      'Strategic advisory and technological modernization guidance for organizations and international clients.',
  },
] as const;

// ============================================================================
// CATEGORY C: PRODUCTS AND SERVICES
// ============================================================================
export const PRODUCTS_AND_SERVICES = [
  {
    category: 'Graphic Design & Corporate Branding',
    summary:
      'Brand identity systems, logos, brochures, corporate letterheads, packaging, signage, and editorial design.',
  },
  {
    category: 'Printing Services',
    summary:
      'High-resolution commercial offset printing, flyers, brochures, large-format vinyl banners, and outdoor signage.',
  },
  {
    category: 'Plaques & Framing',
    summary:
      'Crystal and royal wood corporate award plaques, customized memorial plaques, and executive certificate framing.',
  },
  {
    category: 'Mobile Application Development',
    summary:
      'Custom Android and cross-platform mobile applications with UI/UX design and interactive prototyping.',
  },
  {
    category: 'Website Development & Digital Solutions',
    summary:
      'Enterprise business websites, CMS portals, custom financial/receipting software, and cloud workflow automation.',
  },
  {
    category: 'AI & Technology Training Programmes',
    summary:
      'Structured practical training including Master AI Tools and Platforms, AI Mobile App Masterclass, and Corporate ICT & AI Productivity Training.',
  },
] as const;

// Preserved backward-compatible export for any existing references
export const OFFICIAL_KNOWLEDGE_PROFILE: CompanyKnowledgeProfile = {
  businessName: COMPANY_INFORMATION.businessName,
  location: `${COMPANY_INFORMATION.location}.`,
  phoneContacts: [...COMPANY_INFORMATION.phoneContacts],
  emailAddresses: [...COMPANY_INFORMATION.emailAddresses],
  officialWebsite: COMPANY_INFORMATION.officialWebsite,
  tagline: COMPANY_INFORMATION.tagline,
  motto: COMPANY_INFORMATION.motto,
  corporateStatement: COMPANY_INFORMATION.corporateStatement,
  brandStatement: COMPANY_INFORMATION.brandStatement,
  founder: COMPANY_INFORMATION.founder,
  founderTitle: COMPANY_INFORMATION.founderTitle,
  background: COMPANY_INFORMATION.background,
  services: PRODUCTS_AND_SERVICES.map((s) => `${s.category}: ${s.summary}`),
  masterclassCourses: [
    {
      name: AI_MOBILE_APP_MASTERCLASS.name,
      levels: [...AI_MOBILE_APP_MASTERCLASS.levels],
      description: AI_MOBILE_APP_MASTERCLASS.focus,
    },
    {
      name: MASTER_AI_TOOLS_PROGRAMME.name,
      levels: ['Practical Programme (Catalogue Tier: Advanced Level)'],
      description: MASTER_AI_TOOLS_PROGRAMME.focus,
    },
    {
      name: OTHER_TRAINING_PROGRAMMES[0].name,
      levels: [...OTHER_TRAINING_PROGRAMMES[0].levels],
      description: OTHER_TRAINING_PROGRAMMES[0].focus,
    },
    {
      name: OTHER_TRAINING_PROGRAMMES[1].name,
      levels: [...OTHER_TRAINING_PROGRAMMES[1].levels],
      description: OTHER_TRAINING_PROGRAMMES[1].focus,
    },
  ],
};

function detectProgrammeInText(q: string): {
  mentionsMasterAiTools: boolean;
  mentionsMobileApp: boolean;
  mentionsCorporateIct: boolean;
} {
  const mentionsMasterAiTools =
    q.includes('master ai tools') ||
    q.includes('ai tools and platforms') ||
    q.includes('ai tools & platforms') ||
    q.includes('tools and platforms') ||
    q.includes('tools & platforms');

  const mentionsMobileApp =
    q.includes('mobile app masterclass') ||
    q.includes('mobile apps masterclass') ||
    q.includes('ai mobile app') ||
    q.includes('mobile apps');

  const mentionsCorporateIct = q.includes('corporate ict');

  return { mentionsMasterAiTools, mentionsMobileApp, mentionsCorporateIct };
}

function resolveProgrammeFromHistory(
  history: ChatHistoryTurn[] = []
): TrainingProgrammeKey | null {
  for (let i = history.length - 1; i >= Math.max(0, history.length - 6); i--) {
    const t = (history[i]?.text || '').toLowerCase();
    const detected = detectProgrammeInText(t);
    if (detected.mentionsMasterAiTools && !detected.mentionsMobileApp) {
      return 'master_ai_tools';
    }
    if (detected.mentionsMobileApp && !detected.mentionsMasterAiTools) {
      return 'ai_mobile_apps';
    }
    if (detected.mentionsCorporateIct) {
      return 'corporate_ict';
    }
  }
  return null;
}

function hasWord(text: string, wordPattern: string): boolean {
  return new RegExp(`\\b(?:${wordPattern})\\b`, 'i').test(text);
}

/**
 * Classifies the user's question into one of the four distinct categories
 * (A. Company Info, B. Training Programmes, C. Products & Services, D. Business Operations)
 * and resolves specific sub-intent + target programme without misrouting course questions
 * to generic company profile responses.
 */
export function classifyAssistantIntent(
  rawQuery: string,
  history: ChatHistoryTurn[] = []
): ClassifiedIntent {
  const q = rawQuery.toLowerCase().trim();
  const { mentionsMasterAiTools, mentionsMobileApp, mentionsCorporateIct } =
    detectProgrammeInText(q);

  const asksForContactOrEnroll =
    q.includes('contact') ||
    q.includes('phone') ||
    q.includes('whatsapp') ||
    hasWord(q, 'call|calls|calling|reach|email|emails|url|website|address|location') ||
    q.includes('e-mail');

  const mentionsCompare =
    (mentionsMasterAiTools && mentionsMobileApp) ||
    q.includes('difference between') ||
    q.includes('compare') ||
    hasWord(q, 'vs|versus');

  // Strong business-operations signals (Category D)
  const isOperationsQuery =
    q.includes('balance') ||
    q.includes('revenue') ||
    q.includes('invoiced') ||
    q.includes('outstanding') ||
    q.includes('receivable') ||
    q.includes('debt') ||
    q.includes('who owes') ||
    q.includes('customer ledger') ||
    q.includes('which customers') ||
    q.includes('recent order') ||
    q.includes('recent service order') ||
    q.includes('recent transaction') ||
    q.includes('transaction status') ||
    q.includes('payment status') ||
    q.includes('receipts issued') ||
    q.includes('audit log') ||
    q.includes('staff account') ||
    q.includes('currency breakdown') ||
    q.includes('by currency');

  if (isOperationsQuery) {
    return {
      category: 'D_OPERATIONS',
      subIntent: 'business_operations',
      programmeKey: 'all',
      mentionsCompare: false,
      asksForContactOrEnroll: false,
    };
  }

  // Training-related keywords (Category B)
  const mentionsTrainingDomain =
    mentionsMasterAiTools ||
    mentionsMobileApp ||
    mentionsCorporateIct ||
    q.includes('course') ||
    q.includes('programme') ||
    q.includes('program') ||
    q.includes('masterclass') ||
    q.includes('training') ||
    q.includes('curriculum') ||
    q.includes('syllabus') ||
    q.includes('topics') ||
    q.includes('will i learn') ||
    q.includes('what will i learn') ||
    q.includes('practical skill') ||
    q.includes('skills will i gain') ||
    q.includes('learning outcome') ||
    q.includes('outcomes') ||
    q.includes('who can join') ||
    q.includes('designed for') ||
    q.includes('target audience') ||
    q.includes('delivered') ||
    q.includes('delivery') ||
    q.includes('zoom') ||
    q.includes('google meet') ||
    q.includes('microsoft teams') ||
    q.includes('learn ai') ||
    q.includes('enroll') ||
    q.includes('admission') ||
    q.includes('certificate') ||
    q.includes('cohort');

  const asksPricing =
    q.includes('how much') ||
    hasWord(q, 'fee|fees|price|prices|pricing|cost|costs|tuition');

  const asksLogistics =
    q.includes('start date') ||
    q.includes('next date') ||
    q.includes('when does') ||
    q.includes('schedule') ||
    q.includes('duration') ||
    q.includes('how long') ||
    q.includes('deadline') ||
    q.includes('enrollment status') ||
    q.includes('admission') ||
    q.includes('certificate');

  // Check recent history if follow-up uses generic training phrasing ("this course", "the training", etc.)
  const historyProgramme = resolveProgrammeFromHistory(history);
  let programmeKey: TrainingProgrammeKey = 'all';
  if (mentionsMasterAiTools) {
    programmeKey = 'master_ai_tools';
  } else if (mentionsMobileApp) {
    programmeKey = 'ai_mobile_apps';
  } else if (mentionsCorporateIct) {
    programmeKey = 'corporate_ict';
  } else if (mentionsTrainingDomain || asksPricing || asksLogistics) {
    programmeKey = historyProgramme || 'master_ai_tools';
  }

  // Note: If query asks about pricing/logistics in a training context OR when recent turn was a training programme
  const isPricingInTrainingContext =
    asksPricing &&
    (mentionsTrainingDomain || Boolean(historyProgramme) || q.includes('training') || q.includes('course'));

  if (mentionsCompare && (mentionsMasterAiTools || mentionsMobileApp || mentionsTrainingDomain)) {
    return {
      category: 'B_TRAINING',
      subIntent: 'training_comparison',
      programmeKey: 'all',
      mentionsCompare: true,
      asksForContactOrEnroll,
    };
  }

  if (isPricingInTrainingContext) {
    return {
      category: 'B_TRAINING',
      subIntent: 'training_pricing',
      programmeKey,
      mentionsCompare: false,
      asksForContactOrEnroll,
    };
  }

  if (asksLogistics && (mentionsTrainingDomain || Boolean(historyProgramme))) {
    return {
      category: 'B_TRAINING',
      subIntent: 'training_unverified_logistics',
      programmeKey,
      mentionsCompare: false,
      asksForContactOrEnroll,
    };
  }

  if (mentionsTrainingDomain) {
    let subIntent: AssistantSubIntent = 'training_programme_overview';
    if (
      q.includes('topic') ||
      q.includes('curriculum') ||
      q.includes('syllabus') ||
      q.includes('what will i learn') ||
      q.includes('learn in') ||
      q.includes('modules')
    ) {
      subIntent = 'training_curriculum';
    } else if (
      hasWord(q, 'skills?|outcomes?|gain|benefit|benefits')
    ) {
      subIntent = 'training_outcomes';
    } else if (
      q.includes('who can join') ||
      q.includes('designed for') ||
      q.includes('target audience') ||
      hasWord(q, 'audience|prerequisite|prerequisites|eligible') ||
      q.includes('for beginners')
    ) {
      subIntent = 'training_audience';
    } else if (
      q.includes('deliver') ||
      q.includes('delivery platform') ||
      q.includes('online platform') ||
      q.includes('learning platform') ||
      q.includes('what platform') ||
      q.includes('which platform') ||
      q.includes('google meet') ||
      q.includes('microsoft teams') ||
      q.includes('in-person') ||
      q.includes('in person') ||
      hasWord(q, 'zoom|online|format|delivery')
    ) {
      subIntent = 'training_delivery';
    }

    return {
      category: 'B_TRAINING',
      subIntent,
      programmeKey,
      mentionsCompare: false,
      asksForContactOrEnroll,
    };
  }

  // Category C: Products & Services
  if (
    q.includes('service') ||
    q.includes('what do you offer') ||
    q.includes('what does the company offer') ||
    q.includes('what does d.a royal') ||
    q.includes('what do you provide') ||
    q.includes('what does the company provide') ||
    q.includes('what do you do') ||
    q.includes('products') ||
    q.includes('graphic design') ||
    q.includes('printing') ||
    q.includes('plaque') ||
    q.includes('web development') ||
    q.includes('mobile app development')
  ) {
    return {
      category: 'C_SERVICES',
      subIntent: 'services_catalogue',
      programmeKey: 'all',
      mentionsCompare: false,
      asksForContactOrEnroll,
    };
  }

  // Category A: Company Contact / Location / Website
  if (asksForContactOrEnroll) {
    return {
      category: 'A_COMPANY',
      subIntent: 'company_contact',
      programmeKey: 'all',
      mentionsCompare: false,
      asksForContactOrEnroll: true,
    };
  }

  // Category A: Leadership / Founder
  if (
    q.includes('founder') ||
    q.includes('dennis') ||
    q.includes('who started') ||
    q.includes('lead ai trainer')
  ) {
    return {
      category: 'A_COMPANY',
      subIntent: 'company_leadership',
      programmeKey: 'all',
      mentionsCompare: false,
      asksForContactOrEnroll: false,
    };
  }

  // Category A: Identity (tagline/motto)
  if (q.includes('tagline') || q.includes('motto') || q.includes('slogan')) {
    return {
      category: 'A_COMPANY',
      subIntent: 'company_identity',
      programmeKey: 'all',
      mentionsCompare: false,
      asksForContactOrEnroll: false,
    };
  }

  // Category A: Company Profile (ONLY when explicitly asking about D.A ROYAL XPRESS / the company itself)
  const explicitlyAsksAboutCompany =
    q.includes('d.a royal') ||
    q.includes('da royal') ||
    q.includes('royal xpress') ||
    q.includes('the company') ||
    q.includes('your company') ||
    q.includes('this company') ||
    q.includes('who are you') ||
    q.includes('what is this system') ||
    q === 'about' ||
    q.includes('company profile') ||
    q.includes('company overview');

  if (explicitlyAsksAboutCompany) {
    return {
      category: 'A_COMPANY',
      subIntent: 'company_profile',
      programmeKey: 'all',
      mentionsCompare: false,
      asksForContactOrEnroll: false,
    };
  }

  // Category D: Generic pricing outside training or operational workspace inquiry
  if (asksPricing) {
    return {
      category: 'C_SERVICES',
      subIntent: 'services_catalogue',
      programmeKey: 'all',
      mentionsCompare: false,
      asksForContactOrEnroll: false,
    };
  }

  return {
    category: 'D_OPERATIONS',
    subIntent: 'general_workspace',
    programmeKey: 'all',
    mentionsCompare: false,
    asksForContactOrEnroll: false,
  };
}

/**
 * Checks whether a query can be answered deterministically offline from
 * Categories A, B, or C without requiring live financial ledger data.
 */
export function isCompanyKnowledgeQuery(
  rawQuery: string,
  history: ChatHistoryTurn[] = []
): boolean {
  const intent = classifyAssistantIntent(rawQuery, history);
  return intent.category !== 'D_OPERATIONS';
}

export interface CatalogueItemSummary {
  name: string;
  category: string;
  currency: string;
  unitPrice: number;
  description?: string;
}

function formatVerifiedFeeLine(
  products: CatalogueItemSummary[],
  matchFn: (name: string) => boolean
): string[] {
  return products
    .filter((p) => matchFn((p.name || '').toLowerCase()))
    .map((p) => `${p.name}: ${p.currency} ${Number(p.unitPrice || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
}

/**
 * Deterministic category-aware knowledge responder (used for offline resilience
 * and direct validation of retrieved category knowledge).
 */
export function getCompanyKnowledgeResponse(
  rawQuery: string,
  history: ChatHistoryTurn[] = [],
  liveProducts: CatalogueItemSummary[] = []
): string | null {
  const intent = classifyAssistantIntent(rawQuery, history);
  const q = rawQuery.toLowerCase();

  // =========================================================================
  // CATEGORY B: TRAINING PROGRAMMES
  // =========================================================================
  if (intent.category === 'B_TRAINING') {
    const masterAiFees = formatVerifiedFeeLine(liveProducts, (n) =>
      n.includes('master ai tools')
    );
    const mobileAppFees = formatVerifiedFeeLine(liveProducts, (n) =>
      n.includes('ai mobile apps')
    );
    const allTrainingFees = formatVerifiedFeeLine(
      liveProducts,
      (n) =>
        n.includes('master ai tools') ||
        n.includes('ai mobile apps') ||
        n.includes('corporate ict') ||
        n.includes('consulting')
    );

    if (intent.subIntent === 'training_comparison') {
      return `**Comparison: Master AI Tools and Platforms vs. AI Mobile App Masterclass**

Both are practical D.A ROYAL XPRESS training programmes, designed for different goals:

### 1. Master AI Tools and Platforms
- **Core Focus:** Practical mastery of modern AI tools and platforms for education, business, productivity, creativity, workflow automation, and no-code problem solving.
- **Who It Suits:** Students, teachers/educators, business owners, professionals, content creators, and beginners seeking practical everyday AI & digital skills (no coding required).
- **Key Skills:** Prompt engineering, content & visual creation, AI workflow automation, no-code smart solutions, and responsible AI use.
- **Delivery:** Online platforms including Zoom, Google Meet, and Microsoft Teams.${
        masterAiFees.length > 0
          ? `\n- **Verified Catalogue Fee:** ${masterAiFees.join(' | ')}`
          : ''
      }

### 2. AI Mobile App Masterclass
- **Core Focus:** Hands-on mobile software engineering—designing, coding, integrating APIs/AI features, and deploying mobile applications.
- **Skill Tiers:** Beginner Level, Intermediate Level, and Advanced Level.
- **Who It Suits:** Aspiring mobile developers, students, and builders who specifically want to create and deploy functional mobile applications.${
        mobileAppFees.length > 0
          ? `\n- **Verified Catalogue Fees:** ${mobileAppFees.join(' | ')}`
          : ''
      }`;
    }

    if (intent.subIntent === 'training_pricing') {
      const targetFees =
        intent.programmeKey === 'master_ai_tools' && masterAiFees.length > 0
          ? masterAiFees
          : intent.programmeKey === 'ai_mobile_apps' && mobileAppFees.length > 0
          ? mobileAppFees
          : allTrainingFees;

      if (targetFees.length > 0) {
        return `**Verified Training Programme Fees (from Services Catalogue)**

${targetFees.map((f) => `- **${f}**`).join('\n')}

*Note: Cohort schedules, installment options, duration, and any promotional/custom group pricing are not specified in the catalogue and require confirmation with D.A ROYAL XPRESS.*`;
      }

      return `**Training Fee Information**

Verified current fee records for that training inquiry are not currently available in this offline view. Please check the **Services Catalogue** or confirm the current fee directly with D.A ROYAL XPRESS administration rather than relying on an estimate.`;
    }

    if (intent.subIntent === 'training_unverified_logistics') {
      return `**Programme Schedule & Administrative Details**

Current cohort start dates, enrollment capacity, programme duration, admission deadlines, and certificate issuance details for **${
        intent.programmeKey === 'ai_mobile_apps'
          ? AI_MOBILE_APP_MASTERCLASS.name
          : MASTER_AI_TOOLS_PROGRAMME.name
      }** are not stored in the system records and require direct confirmation from **D.A ROYAL XPRESS**.

If you would like details on curriculum topics, learning outcomes, target audience, or online delivery platforms, I can share those right away.`;
    }

    // Specific AI Mobile App Masterclass response if explicitly asked
    if (intent.programmeKey === 'ai_mobile_apps') {
      return `**${AI_MOBILE_APP_MASTERCLASS.name}** (D.A ROYAL XPRESS)

**Programme Focus:**
${AI_MOBILE_APP_MASTERCLASS.focus}

**Available Skill Levels:**
${AI_MOBILE_APP_MASTERCLASS.learningProgression.map((l) => `- ${l}`).join('\n')}

**Target Audience:**
${AI_MOBILE_APP_MASTERCLASS.targetAudience.map((a) => `- ${a}`).join('\n')}${
        mobileAppFees.length > 0
          ? `\n\n**Verified Catalogue Fees:**\n${mobileAppFees.map((f) => `- ${f}`).join('\n')}`
          : ''
      }`;
    }

    // Specific sub-intents for Master AI Tools and Platforms
    if (intent.subIntent === 'training_curriculum') {
      return `**What You Will Learn in Master AI Tools and Platforms**
*Training Provider: D.A ROYAL XPRESS*

The programme covers **12 practical learning areas**:
${MASTER_AI_TOOLS_PROGRAMME.coreLearningAreas
  .map((area, idx) => `${idx + 1}. ${area}`)
  .join('\n')}

**Practical Learning Approach:**
${MASTER_AI_TOOLS_PROGRAMME.practicalApproach}`;
    }

    if (intent.subIntent === 'training_outcomes') {
      return `**Practical Skills & Expected Learning Outcomes — Master AI Tools and Platforms**
*Training Provider: D.A ROYAL XPRESS*

Upon completing the programme, participants should develop the ability to:
${MASTER_AI_TOOLS_PROGRAMME.learningOutcomes.map((o) => `- ${o}`).join('\n')}

**Practical Approach:**
${MASTER_AI_TOOLS_PROGRAMME.practicalApproach}`;
    }

    if (intent.subIntent === 'training_audience') {
      return `**Who Can Join — Master AI Tools and Platforms**
*Training Provider: D.A ROYAL XPRESS*

This programme is designed for a broad range of participants seeking practical AI and digital skills, including:
${MASTER_AI_TOOLS_PROGRAMME.targetAudience.map((a) => `- ${a}`).join('\n')}

No traditional coding background is required—the training covers foundational concepts alongside no-code solutions, guided exercises, and practical real-world use.`;
    }

    if (intent.subIntent === 'training_delivery') {
      return `**How Training Is Delivered — Master AI Tools and Platforms**
*Training Provider: D.A ROYAL XPRESS*

**Online Learning Platforms:**
The programme can be delivered through interactive online platforms including:
${MASTER_AI_TOOLS_PROGRAMME.deliveryPlatforms.map((p) => `- **${p}**`).join('\n')}

**Teaching Approach:**
${MASTER_AI_TOOLS_PROGRAMME.practicalApproach}

*Note: Exact session timetables, cohort dates, and duration require confirmation from D.A ROYAL XPRESS administration.*`;
    }

    // Overview for Master AI Tools and Platforms (or general list if explicitly asking for "all courses/masterclasses")
    if (
      intent.programmeKey === 'all' ||
      q.includes('list') ||
      q.includes('all courses') ||
      q.includes('what courses') ||
      q.includes('training programmes') ||
      q.includes('available training')
    ) {
      return `**D.A ROYAL XPRESS Training Programmes**

1. **${MASTER_AI_TOOLS_PROGRAMME.name}**
   - **Focus:** ${MASTER_AI_TOOLS_PROGRAMME.focus}
   - **Delivery:** Interactive online sessions via ${MASTER_AI_TOOLS_PROGRAMME.deliveryPlatforms.join(', ')}.

2. **${AI_MOBILE_APP_MASTERCLASS.name}**
   - **Levels:** ${AI_MOBILE_APP_MASTERCLASS.levels.join(', ')}
   - **Focus:** ${AI_MOBILE_APP_MASTERCLASS.focus}

3. **${OTHER_TRAINING_PROGRAMMES[0].name}**
   - **Focus:** ${OTHER_TRAINING_PROGRAMMES[0].focus}

4. **${OTHER_TRAINING_PROGRAMMES[1].name}**
   - **Focus:** ${OTHER_TRAINING_PROGRAMMES[1].focus}

Let me know if you would like the full curriculum, learning outcomes, or target audience for any specific programme.`;
    }

    // Default Category B overview: Master AI Tools and Platforms
    return `**${MASTER_AI_TOOLS_PROGRAMME.name}**
*Training Provider: ${MASTER_AI_TOOLS_PROGRAMME.provider}*

**Programme Focus:**
${MASTER_AI_TOOLS_PROGRAMME.focus}

**Core Learning Areas:**
${MASTER_AI_TOOLS_PROGRAMME.coreLearningAreas
  .map((area, idx) => `${idx + 1}. ${area}`)
  .join('\n')}

**Practical Learning Approach & Delivery:**
- ${MASTER_AI_TOOLS_PROGRAMME.practicalApproach}
- Delivered using online learning platforms including **${MASTER_AI_TOOLS_PROGRAMME.deliveryPlatforms.join(', ')}**.

**Expected Learning Outcomes:**
${MASTER_AI_TOOLS_PROGRAMME.learningOutcomes.map((o) => `- ${o}`).join('\n')}

**Target Audience:**
${MASTER_AI_TOOLS_PROGRAMME.targetAudience.map((a) => `- ${a}`).join('\n')}${
      masterAiFees.length > 0
        ? `\n\n**Verified Catalogue Fee:** ${masterAiFees.join(' | ')}`
        : ''
    }`;
  }

  // =========================================================================
  // CATEGORY C: PRODUCTS AND SERVICES
  // =========================================================================
  if (intent.category === 'C_SERVICES') {
    return `**D.A ROYAL XPRESS Products & Services**

${PRODUCTS_AND_SERVICES.map(
  (s, idx) => `${idx + 1}. **${s.category}**\n   ${s.summary}`
).join('\n\n')}`;
  }

  // =========================================================================
  // CATEGORY A: COMPANY INFORMATION
  // =========================================================================
  if (intent.category === 'A_COMPANY') {
    if (intent.subIntent === 'company_contact') {
      return `**Official Contact Details — ${COMPANY_INFORMATION.businessName}**

- **Location:** ${COMPANY_INFORMATION.location}
- **Phone / WhatsApp:** ${COMPANY_INFORMATION.phoneContacts.join(' | ')}
- **Email:** ${COMPANY_INFORMATION.emailAddresses.join(' | ')}
- **Official Website:** ${COMPANY_INFORMATION.officialWebsite}`;
    }

    if (intent.subIntent === 'company_leadership') {
      return `**${COMPANY_INFORMATION.businessName} Leadership**

- **Founder & Lead AI Trainer:** ${COMPANY_INFORMATION.founder}
- **Location:** ${COMPANY_INFORMATION.location}
- **Corporate Statement:** "${COMPANY_INFORMATION.corporateStatement}"`;
    }

    if (intent.subIntent === 'company_identity') {
      return `**${COMPANY_INFORMATION.businessName} Brand Identity**

- **Tagline:** ${COMPANY_INFORMATION.tagline}
- **Motto:** ${COMPANY_INFORMATION.motto}
- **Corporate Statement:** "${COMPANY_INFORMATION.corporateStatement}"
- **Brand Statement:** "${COMPANY_INFORMATION.brandStatement}"`;
    }

    return `**About ${COMPANY_INFORMATION.businessName}**

${COMPANY_INFORMATION.background}

- **Core Pillars:** ${COMPANY_INFORMATION.tagline}
- **Motto:** ${COMPANY_INFORMATION.motto}
- **Mission:** ${COMPANY_INFORMATION.corporateStatement}
- **Founder & Lead AI Trainer:** ${COMPANY_INFORMATION.founder}
- **Location:** ${COMPANY_INFORMATION.location}
- **Official Website:** ${COMPANY_INFORMATION.officialWebsite}
- **Contacts:** ${COMPANY_INFORMATION.phoneContacts.join(' | ')} · ${COMPANY_INFORMATION.emailAddresses.join(' | ')}`;
  }

  return null;
}

export interface GroundedPromptContextInput {
  intent: ClassifiedIntent;
  products: CatalogueItemSummary[];
  currencyBreakdownText: string;
  customerOverviewText: string;
  statusCounts: Record<string, number>;
  receiptsCount: number;
  recentTransactions: unknown[];
  operatorName: string;
  operatorRole: string;
  dataSourceMode: string;
}

/**
 * Builds a category-scoped systemInstruction for Gemini so the model receives
 * ONLY the knowledge category relevant to the user's question and never dumps
 * unrelated corporate boilerplate onto course or service questions.
 */
export function buildGroundedAiSystemInstruction(
  input: GroundedPromptContextInput
): string {
  const {
    intent,
    products,
    currencyBreakdownText,
    customerOverviewText,
    statusCounts,
    receiptsCount,
    recentTransactions,
    operatorName,
    operatorRole,
    dataSourceMode,
  } = input;

  const baseRules = `You are the D.A ROYAL XPRESS AI Business Assistant.

CORE RESPONSE RULES:
1. DIRECTLY ANSWER THE QUESTION ASKED. Understand the user's specific intent and focus strictly on that topic.
2. DO NOT RETREAT TO GENERIC CORPORATE PROFILES: Never open with or dump D.A ROYAL XPRESS's location, motto, founder bio, website, or contact numbers unless the user specifically asks about the company, leadership, or how to contact/reach D.A ROYAL XPRESS.
3. CATEGORY DISCIPLINE: Keep Company Information (A), Training Programmes (B), Products & Services (C), and Business Operations (D) strictly separated.
4. ZERO FABRICATION: Never invent cohort dates, enrollment status, training duration, admission deadlines, certificate rules, or unverified prices. If a detail is not in the verified context below, explicitly state that it needs confirmation from D.A ROYAL XPRESS.
5. READ-ONLY SAFETY: Never claim to create, modify, or delete transactions, payments, receipts, customers, or users.
6. CURRENCY SEGREGATION: Never blend or sum amounts across different currencies (e.g., GHS vs USD).
7. STRICT DOMAIN PROHIBITION: Never mention "www.daroyalenterprise.com".
8. STRUCTURE: Use clear headings and concise bullet points for multi-part answers.
9. Current Operator: ${operatorName} (${operatorRole})`;

  // Inject ONLY the matching category block(s)
  if (intent.category === 'B_TRAINING') {
    const trainingCatalogueRows = products
      .filter(
        (p) =>
          p.category === 'AI and Technology Training' ||
          p.name.toLowerCase().includes('masterclass') ||
          p.name.toLowerCase().includes('master ai') ||
          p.name.toLowerCase().includes('training')
      )
      .map(
        (p) =>
          `  - ${p.name} | Verified Catalogue Price: ${p.currency} ${Number(
            p.unitPrice || 0
          ).toFixed(2)}${p.description ? ` | ${p.description}` : ''}`
      )
      .join('\n');

    const contactSnippet = intent.asksForContactOrEnroll
      ? `\nVERIFIED ENROLLMENT CONTACT (only include because user asked how to contact/enroll):\n- Phone/WhatsApp: ${COMPANY_INFORMATION.phoneContacts.join(', ')}\n- Email: ${COMPANY_INFORMATION.emailAddresses.join(', ')}\n- Location: ${COMPANY_INFORMATION.location}`
      : '';

    return `${baseRules}

ACTIVE CATEGORY: B — TRAINING PROGRAMMES (Classified Intent: ${intent.subIntent}, Target Programme: ${intent.programmeKey})
IMPORTANT: Focus on the requested training programme. Mention D.A ROYAL XPRESS briefly as the training provider, and DO NOT output company motto, corporate bio, website URL, or phone numbers unless requested.

VERIFIED PROGRAMME 1 — ${MASTER_AI_TOOLS_PROGRAMME.name}:
- Training Provider: ${MASTER_AI_TOOLS_PROGRAMME.provider}
- Programme Focus: ${MASTER_AI_TOOLS_PROGRAMME.focus}
- 12 Core Learning Areas:
${MASTER_AI_TOOLS_PROGRAMME.coreLearningAreas.map((a, i) => `  ${i + 1}. ${a}`).join('\n')}
- Practical Learning Approach: ${MASTER_AI_TOOLS_PROGRAMME.practicalApproach}
- Training Delivery Platforms: ${MASTER_AI_TOOLS_PROGRAMME.deliveryPlatforms.join(', ')}
- Expected Learning Outcomes:
${MASTER_AI_TOOLS_PROGRAMME.learningOutcomes.map((o) => `  - ${o}`).join('\n')}
- Target Audience:
${MASTER_AI_TOOLS_PROGRAMME.targetAudience.map((t) => `  - ${t}`).join('\n')}
- Logistics & Unverified Fields Rule: ${MASTER_AI_TOOLS_PROGRAMME.unverifiedFieldsPolicy}

VERIFIED PROGRAMME 2 — ${AI_MOBILE_APP_MASTERCLASS.name}:
- Training Provider: ${AI_MOBILE_APP_MASTERCLASS.provider}
- Focus: ${AI_MOBILE_APP_MASTERCLASS.focus}
- Skill Levels:
${AI_MOBILE_APP_MASTERCLASS.learningProgression.map((l) => `  - ${l}`).join('\n')}
- Target Audience:
${AI_MOBILE_APP_MASTERCLASS.targetAudience.map((t) => `  - ${t}`).join('\n')}

OTHER VERIFIED TRAINING PROGRAMMES:
${OTHER_TRAINING_PROGRAMMES.map((p) => `- ${p.name} (${p.levels.join(', ')}): ${p.focus}`).join('\n')}

VERIFIED SERVICES CATALOGUE FEE RECORDS (Source: ${dataSourceMode}):
${trainingCatalogueRows || '  - No live training fee rows found; state that current fees require confirmation.'}${contactSnippet}`;
  }

  if (intent.category === 'C_SERVICES') {
    const catalogueList = products
      .map(
        (p) =>
          `  - [${p.category}] ${p.name} (${p.currency} ${Number(p.unitPrice || 0).toFixed(2)})`
      )
      .join('\n');

    return `${baseRules}

ACTIVE CATEGORY: C — PRODUCTS AND SERVICES
IMPORTANT: Answer directly with D.A ROYAL XPRESS's products and services. Do not substitute a generic corporate biography or contact dump unless requested.

CORE SERVICE PILLARS:
${PRODUCTS_AND_SERVICES.map((s) => `- ${s.category}: ${s.summary}`).join('\n')}

VERIFIED SERVICES CATALOGUE ITEMS (Source: ${dataSourceMode}):
${catalogueList || '  - Catalogue items unavailable.'}`;
  }

  if (intent.category === 'A_COMPANY') {
    return `${baseRules}

ACTIVE CATEGORY: A — COMPANY INFORMATION (Sub-intent: ${intent.subIntent})

VERIFIED COMPANY PROFILE:
- Company Name: ${COMPANY_INFORMATION.businessName}
- Background: ${COMPANY_INFORMATION.background}
- Tagline: ${COMPANY_INFORMATION.tagline}
- Motto: ${COMPANY_INFORMATION.motto}
- Corporate Statement: ${COMPANY_INFORMATION.corporateStatement}
- Brand Statement: ${COMPANY_INFORMATION.brandStatement}
- Founder & Lead AI Trainer: ${COMPANY_INFORMATION.founder} (${COMPANY_INFORMATION.founderTitle})
- Location: ${COMPANY_INFORMATION.location}
- Phone/WhatsApp: ${COMPANY_INFORMATION.phoneContacts.join(', ')}
- Official Emails: ${COMPANY_INFORMATION.emailAddresses.join(', ')}
- Official Website: ${COMPANY_INFORMATION.officialWebsite}`;
  }

  // Category D: Business Operations
  return `${baseRules}

ACTIVE CATEGORY: D — BUSINESS OPERATIONS (Source: ${dataSourceMode})

REAL-TIME FINANCIAL & OPERATIONAL SNAPSHOT:
- Segregated Currency Ledgers:
${currencyBreakdownText || '  - No transactions recorded yet.'}
- Customer Ledger Summary: ${customerOverviewText}
- Transaction Status Counts: Paid in Full: ${statusCounts.paid || 0}, Partially Paid: ${statusCounts['partially paid'] || 0}, Unpaid: ${statusCounts.unpaid || 0}
- Total Verified Receipts Issued: ${receiptsCount}
- Recent Transactions Sample:
${JSON.stringify(recentTransactions, null, 2)}

Also available if asked in follow-up:
- Training Programmes: ${MASTER_AI_TOOLS_PROGRAMME.name}, ${AI_MOBILE_APP_MASTERCLASS.name}, Corporate ICT & AI Productivity Training.`;
}
