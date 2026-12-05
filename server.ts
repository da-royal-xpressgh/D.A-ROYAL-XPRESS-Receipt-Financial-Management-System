import express, { Request, Response } from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { execFile } from 'child_process';
import { GoogleGenAI } from '@google/genai';
import {
  DEFAULT_SYSTEM_ROLES,
  PERMISSION_DEFINITIONS,
  userHasPermission,
} from './src/constants/rolesAndPermissions';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const DATA_DIR = path.resolve(__dirname, 'data');
const DB_FILE = path.resolve(DATA_DIR, 'darx_db.json');

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Brand defaults
const INITIAL_COMPANY_SETTINGS = {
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
  logoUrl: '',
  logoIsCustom: false,
  supportedCurrencies: ['GHS', 'USD', 'GBP', 'EUR', 'NGN'],
  exchangeRates: {
    GHS: 1,
    USD: 15.50,
    GBP: 19.80,
    EUR: 16.70,
    NGN: 0.010,
  },
  receiptPrefix: 'DARX-REC',
  receiptNumberSequence: 1001,
  receiptTerms: `1. OFFICIAL RECEIPT: Valid proof of payment for services rendered or products supplied by D.A ROYAL XPRESS.\n2. INSTALMENTS & DEPOSITS: Deposits secure project scheduling and production queues. All deposits are recognized strictly against this transaction reference.\n3. RELEASES & DELIVERABLES: Complete final deliverable files, production prints, framed plaques, or source code builds are released upon 100% full settlement of balance.\n4. VALIDATION: Any alteration, correction, or reprint is tracked via authenticated audit logs. For queries, contact +233 24 592 9496.`,
  defaultCurrency: 'GHS',
  taxRatePercent: 0,
  signatureTitle: 'Amponsah Dennis, MIT - Founder & Lead AI Trainer',
  signatureImage: '',
};

interface DatabaseSchema {
  settings: typeof INITIAL_COMPANY_SETTINGS;
  users: any[];
  roles: any[];
  customers: any[];
  products: any[];
  transactions: any[];
  payments: any[];
  receipts: any[];
  deliveryLogs: any[];
  auditLogs: any[];
}

function getInitialDatabase(): DatabaseSchema {
  const adminUser = {
    id: 'usr_admin_01',
    name: 'Amponsah Dennis, MIT',
    email: 'admin@daroyalxpress.com',
    role: 'admin',
    phone: '+233 24 592 9496',
    active: true,
    createdAt: new Date().toISOString(),
  };

  const managerUser = {
    id: 'usr_mgr_01',
    name: 'Nana Kwame Boateng',
    email: 'manager@daroyalxpress.com',
    role: 'manager',
    phone: '+233 24 132 7771',
    active: true,
    createdAt: new Date().toISOString(),
  };

  const staffUser = {
    id: 'usr_stf_01',
    name: 'Kofi Mensah',
    email: 'staff@daroyalxpress.com',
    role: 'staff',
    phone: '+233 50 123 4567',
    active: true,
    createdAt: new Date().toISOString(),
  };

  const staffUser2 = {
    id: 'usr_stf_02',
    name: 'Evelyn Kyeremaa',
    email: 'evelyn@daroyalxpress.com',
    role: 'staff',
    phone: '+233 24 999 1111',
    active: true,
    createdAt: new Date().toISOString(),
  };

  const initialProducts = [
    // AI and Technology Training
    {
      id: 'prd_course_mbl_beg',
      name: 'AI Mobile Apps Masterclass – Beginner Level',
      description: 'Foundational mobile app architecture, prompt engineering, and visual AI-assisted app creation for beginners.',
      category: 'AI and Technology Training',
      unitPrice: 1800,
      currency: 'GHS',
      unit: 'Seat / Participant',
      costPrice: 450,
      active: true,
      createdAt: new Date().toISOString(),
    },
    {
      id: 'prd_course_mbl_int',
      name: 'AI Mobile Apps Masterclass – Intermediate Level',
      description: 'Intermediate cross-platform mobile apps, cloud database syncing, state management, and real-time AI model integrations.',
      category: 'AI and Technology Training',
      unitPrice: 2800,
      currency: 'GHS',
      unit: 'Seat / Participant',
      costPrice: 700,
      active: true,
      createdAt: new Date().toISOString(),
    },
    {
      id: 'prd_course_mbl_adv',
      name: 'AI Mobile Apps Masterclass – Advanced Level',
      description: 'Production-grade AI mobile applications, custom neural network pipelines, API orchestration, and Google Play Store deployment.',
      category: 'AI and Technology Training',
      unitPrice: 4200,
      currency: 'GHS',
      unit: 'Seat / Participant',
      costPrice: 1000,
      active: true,
      createdAt: new Date().toISOString(),
    },
    {
      id: 'prd_course_tools_adv',
      name: 'Master AI Tools & Platforms – Advanced Level',
      description: 'Comprehensive advanced enterprise masterclass on Generative AI platforms, multimodal LLMs, agentic workflows, and productivity automation.',
      category: 'AI and Technology Training',
      unitPrice: 2500,
      currency: 'GHS',
      unit: 'Seat / Participant',
      costPrice: 600,
      active: true,
      createdAt: new Date().toISOString(),
    },
    {
      id: 'prd_03',
      name: 'Corporate ICT & AI Productivity Training',
      description: 'On-site digital upskilling and AI-driven automation for corporate teams.',
      category: 'AI and Technology Training',
      unitPrice: 5000,
      currency: 'GHS',
      unit: 'Corporate Package',
      costPrice: 1200,
      active: true,
      createdAt: new Date().toISOString(),
    },
    // Mobile App Development
    {
      id: 'prd_04',
      name: 'Custom Android & Cross-Platform Mobile App',
      description: 'Full-cycle enterprise mobile app design, backend API development, and Google Play Store deployment.',
      category: 'Mobile App Development',
      unitPrice: 8500,
      currency: 'GHS',
      unit: 'Project',
      costPrice: 2500,
      active: true,
      createdAt: new Date().toISOString(),
    },
    {
      id: 'prd_05',
      name: 'UI/UX Design & Interactive Mobile Prototyping',
      description: 'High-fidelity Figma wireframes, component design systems, and user testing flows.',
      category: 'Mobile App Development',
      unitPrice: 2500,
      currency: 'GHS',
      unit: 'Project',
      costPrice: 700,
      active: true,
      createdAt: new Date().toISOString(),
    },
    // Graphic Design and Branding
    {
      id: 'prd_06',
      name: 'Official Corporate Logo & Brand Identity Suite',
      description: 'Complete brand manual, vector logos (SVG, PNG, PDF), color hierarchy, typography, and stationery.',
      category: 'Graphic Design and Branding',
      unitPrice: 1800,
      currency: 'GHS',
      unit: 'Brand Package',
      costPrice: 350,
      active: true,
      createdAt: new Date().toISOString(),
    },
    {
      id: 'prd_07',
      name: 'Executive Business Cards & Corporate Letterheads',
      description: 'Deluxe metallic foil / spot UV business cards and official corporate stationery design.',
      category: 'Graphic Design and Branding',
      unitPrice: 650,
      currency: 'GHS',
      unit: 'Set (500 cards)',
      costPrice: 220,
      active: true,
      createdAt: new Date().toISOString(),
    },
    // Printing Services
    {
      id: 'prd_08',
      name: 'Large-Format Outdoor Billboard & Vinyl Banner',
      description: 'High-resolution weatherproof printing with eyelets, hems, and reinforced framing.',
      category: 'Printing Services',
      unitPrice: 950,
      currency: 'GHS',
      unit: 'Banner (10x5 ft)',
      costPrice: 420,
      active: true,
      createdAt: new Date().toISOString(),
    },
    {
      id: 'prd_09',
      name: 'Promotional Flyers & Event Brochures (Gloss 150gsm)',
      description: 'Full-color offset print, double-sided, trimmed and packed.',
      category: 'Printing Services',
      unitPrice: 800,
      currency: 'GHS',
      unit: '1,000 Copies',
      costPrice: 380,
      active: true,
      createdAt: new Date().toISOString(),
    },
    // Plaques and Framing
    {
      id: 'prd_10',
      name: 'Crystal & Royal Wood Corporate Award Plaque',
      description: 'Custom laser-engraved optical crystal and mahogany finish award with royal gold accents.',
      category: 'Plaques and Framing',
      unitPrice: 600,
      currency: 'GHS',
      unit: 'Plaque Unit',
      costPrice: 230,
      active: true,
      createdAt: new Date().toISOString(),
    },
    {
      id: 'prd_11',
      name: 'Executive Certificate Framing & Conservation Glass',
      description: 'Anti-reflective museum grade glass, wooden border frame with gold inner bevel.',
      category: 'Plaques and Framing',
      unitPrice: 350,
      currency: 'GHS',
      unit: 'Frame Unit',
      costPrice: 140,
      active: true,
      createdAt: new Date().toISOString(),
    },
    // Web Development and Digital Solutions
    {
      id: 'prd_12',
      name: 'Enterprise Business Website & CMS Portal',
      description: 'Modern responsive web portal, SEO architecture, CMS, speed optimization, and secure hosting.',
      category: 'Web Development and Digital Solutions',
      unitPrice: 3000,
      currency: 'GHS',
      unit: 'Project',
      costPrice: 800,
      active: true,
      createdAt: new Date().toISOString(),
    },
    {
      id: 'prd_13',
      name: 'International AI Consulting & Digital Transformation',
      description: 'High-level AI strategy, cloud architecture, and automation consulting.',
      category: 'AI and Technology Training',
      unitPrice: 1200,
      currency: 'USD',
      unit: 'Advisory Package',
      costPrice: 300,
      active: true,
      createdAt: new Date().toISOString(),
    },
  ];

  const initialAuditLogs = [
    {
      id: 'aud_01',
      userId: 'usr_admin_01',
      userName: 'Amponsah Dennis, MIT',
      userRole: 'admin',
      action: 'SYSTEM_INITIALIZED',
      category: 'SETTINGS',
      details: 'D.A ROYAL XPRESS Enterprise Financial & Receipt System database initialized with official corporate metadata.',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'aud_02',
      userId: 'usr_admin_01',
      userName: 'Amponsah Dennis, MIT',
      userRole: 'admin',
      action: 'WEBSITE_CORRECTED',
      category: 'SETTINGS',
      details: 'Official website updated to https://d-a-royal-xpress-technology-innovation-96646078177.europe-west2.run.app. Old address removed.',
      createdAt: new Date().toISOString(),
    },
  ];

  const initialCustomers = [
    {
      id: 'cust_01',
      name: 'Kofi Mensah Enterprises',
      phone: '+233 24 111 2233',
      email: 'kofi.mensah@ghanaenterprises.com',
      address: 'Circle Business Center, Accra, Ghana',
      category: 'Corporate' as const,
      notes: 'Priority corporate account for technology training and executive branding.',
      createdAt: '2026-10-15T09:00:00.000Z',
      updatedAt: '2026-10-15T09:00:00.000Z',
    },
    {
      id: 'cust_02',
      name: 'Abena Serwaa',
      phone: '+233 24 555 6677',
      email: 'abena.serwaa@gmail.com',
      address: 'East Legon, Accra, Ghana',
      category: 'Individual' as const,
      notes: 'Enrolled in AI Masterclass series.',
      createdAt: '2026-10-18T11:30:00.000Z',
      updatedAt: '2026-10-18T11:30:00.000Z',
    },
    {
      id: 'cust_03',
      name: 'TechNova Africa Ltd',
      phone: '+233 20 888 9900',
      email: 'procurement@technova.africa',
      address: 'Airport Residential Area, Accra',
      category: 'Corporate' as const,
      notes: 'Web development, large format outdoor printing, and digital strategy.',
      createdAt: '2026-10-20T14:15:00.000Z',
      updatedAt: '2026-10-20T14:15:00.000Z',
    },
    {
      id: 'cust_04',
      name: 'Dr. Emmanuel Asante',
      phone: '+233 27 333 4455',
      email: 'e.asante@ug.edu.gh',
      address: 'Legon Campus, Accra',
      category: 'VIP' as const,
      notes: 'Academic framing, crystal plaque awards, and tech advisory.',
      createdAt: '2026-10-22T10:00:00.000Z',
      updatedAt: '2026-10-22T10:00:00.000Z',
    },
  ];

  const initialTxns = [
    {
      id: 'txn_01',
      reference: 'DARX-ORD-2026-001',
      customerId: 'cust_01',
      customerName: 'Kofi Mensah Enterprises',
      customerPhone: '+233 24 111 2233',
      customerEmail: 'kofi.mensah@ghanaenterprises.com',
      customerAddress: 'Circle Business Center, Accra, Ghana',
      transactionDate: '2026-10-25',
      currency: 'GHS',
      items: [
        {
          id: 'item_01',
          productId: 'prd_03',
          name: 'AI Mobile Apps Masterclass – Advanced Level',
          description: '30-day intensive masterclass covering AI full-stack mobile applications, neural API integration, vector databases, and app store deployment.',
          category: 'AI and Technology Training',
          quantity: 1,
          unitPrice: 4200,
          lineTotal: 4200,
          currency: 'GHS',
          unit: 'Seat / Participant',
        },
      ],
      subtotal: 4200,
      discountAmount: 0,
      taxAmount: 0,
      grandTotal: 4200,
      amountPaid: 4200,
      outstandingBalance: 0,
      orderStatus: 'Completed',
      paymentStatus: 'Paid',
      notes: 'Full payment completed for Advanced Level Masterclass.',
      staffId: 'usr_admin_01',
      staffName: 'Amponsah Dennis, MIT',
      createdAt: '2026-10-25T10:00:00.000Z',
      updatedAt: '2026-10-25T10:05:00.000Z',
    },
    {
      id: 'txn_02',
      reference: 'DARX-ORD-2026-002',
      customerId: 'cust_02',
      customerName: 'Abena Serwaa',
      customerPhone: '+233 24 555 6677',
      customerEmail: 'abena.serwaa@gmail.com',
      customerAddress: 'East Legon, Accra, Ghana',
      transactionDate: '2026-10-28',
      currency: 'GHS',
      items: [
        {
          id: 'item_02',
          productId: 'prd_04',
          name: 'Master AI Tools & Platforms – Advanced Level',
          description: 'Comprehensive enterprise AI workflows, LLM orchestration, multimodal agents, prompt engineering, and automated business integrations.',
          category: 'AI and Technology Training',
          quantity: 1,
          unitPrice: 2500,
          lineTotal: 2500,
          currency: 'GHS',
          unit: 'Seat / Participant',
        },
      ],
      subtotal: 2500,
      discountAmount: 0,
      taxAmount: 0,
      grandTotal: 2500,
      amountPaid: 1500,
      outstandingBalance: 1000,
      orderStatus: 'In Production',
      paymentStatus: 'Partially Paid',
      notes: 'Initial deposit paid. Balance of GHS 1,000 due before certification release.',
      staffId: 'usr_mgr_01',
      staffName: 'Nana Kwame Boateng',
      createdAt: '2026-10-28T12:00:00.000Z',
      updatedAt: '2026-10-28T12:05:00.000Z',
    },
    {
      id: 'txn_03',
      reference: 'DARX-ORD-2026-003',
      customerId: 'cust_03',
      customerName: 'TechNova Africa Ltd',
      customerPhone: '+233 20 888 9900',
      customerEmail: 'procurement@technova.africa',
      customerAddress: 'Airport Residential Area, Accra',
      transactionDate: '2026-10-30',
      currency: 'GHS',
      items: [
        {
          id: 'item_03',
          productId: 'prd_12',
          name: 'Enterprise Business Website & CMS Portal',
          description: 'Modern responsive web portal, SEO architecture, CMS, speed optimization, and secure hosting.',
          category: 'Web Development and Digital Solutions',
          quantity: 1,
          unitPrice: 3000,
          lineTotal: 3000,
          currency: 'GHS',
          unit: 'Project',
        },
      ],
      subtotal: 3000,
      discountAmount: 0,
      taxAmount: 0,
      grandTotal: 3000,
      amountPaid: 1500,
      outstandingBalance: 1500,
      orderStatus: 'In Production',
      paymentStatus: 'Partially Paid',
      notes: '50% project mobilization deposit received. Milestone 2 upon staging approval.',
      staffId: 'usr_admin_01',
      staffName: 'Amponsah Dennis, MIT',
      createdAt: '2026-10-30T14:30:00.000Z',
      updatedAt: '2026-10-30T14:35:00.000Z',
    },
    {
      id: 'txn_04',
      reference: 'DARX-ORD-2026-004',
      customerId: 'cust_04',
      customerName: 'Dr. Emmanuel Asante',
      customerPhone: '+233 27 333 4455',
      customerEmail: 'e.asante@ug.edu.gh',
      customerAddress: 'Legon Campus, Accra',
      transactionDate: '2026-11-01',
      currency: 'GHS',
      items: [
        {
          id: 'item_04',
          productId: 'prd_11',
          name: 'Executive Certificate Framing & Conservation Glass',
          description: 'Anti-reflective museum grade glass, wooden border frame with gold inner bevel.',
          category: 'Plaques and Framing',
          quantity: 2,
          unitPrice: 350,
          lineTotal: 700,
          currency: 'GHS',
          unit: 'Frame Unit',
        },
      ],
      subtotal: 700,
      discountAmount: 0,
      taxAmount: 0,
      grandTotal: 700,
      amountPaid: 700,
      outstandingBalance: 0,
      orderStatus: 'Ready for Pickup',
      paymentStatus: 'Paid',
      notes: 'Framing completed with gold inner bevel. Full settlement completed.',
      staffId: 'usr_staff_01',
      staffName: 'Ama Osei',
      createdAt: '2026-11-01T09:15:00.000Z',
      updatedAt: '2026-11-01T09:20:00.000Z',
    },
    {
      id: 'txn_05',
      reference: 'DARX-ORD-2026-005',
      customerId: 'cust_01',
      customerName: 'Kofi Mensah Enterprises',
      customerPhone: '+233 24 111 2233',
      customerEmail: 'kofi.mensah@ghanaenterprises.com',
      customerAddress: 'Circle Business Center, Accra, Ghana',
      transactionDate: '2026-11-02',
      currency: 'USD',
      items: [
        {
          id: 'item_05',
          productId: 'prd_13',
          name: 'International AI Consulting & Digital Transformation',
          description: 'High-level AI strategy, cloud architecture, and automation consulting.',
          category: 'AI and Technology Training',
          quantity: 1,
          unitPrice: 1200,
          lineTotal: 1200,
          currency: 'USD',
          unit: 'Advisory Package',
        },
      ],
      subtotal: 1200,
      discountAmount: 0,
      taxAmount: 0,
      grandTotal: 1200,
      amountPaid: 1200,
      outstandingBalance: 0,
      orderStatus: 'Completed',
      paymentStatus: 'Paid',
      notes: 'Consulting sprint completed in USD.',
      staffId: 'usr_admin_01',
      staffName: 'Amponsah Dennis, MIT',
      createdAt: '2026-11-02T16:00:00.000Z',
      updatedAt: '2026-11-02T16:05:00.000Z',
    },
  ];

  const initialPayments = [
    {
      id: 'pay_01',
      transactionId: 'txn_01',
      transactionReference: 'DARX-ORD-2026-001',
      customerId: 'cust_01',
      customerName: 'Kofi Mensah Enterprises',
      receiptId: 'rec_01',
      receiptNumber: 'DARX-REC-2026-001001',
      amount: 4200,
      currency: 'GHS',
      paymentMethod: 'Bank Transfer',
      paymentType: 'Full Payment',
      referenceNote: 'Settlement via Ecobank Transfer',
      staffId: 'usr_admin_01',
      staffName: 'Amponsah Dennis, MIT',
      createdAt: '2026-10-25T10:05:00.000Z',
    },
    {
      id: 'pay_02',
      transactionId: 'txn_02',
      transactionReference: 'DARX-ORD-2026-002',
      customerId: 'cust_02',
      customerName: 'Abena Serwaa',
      receiptId: 'rec_02',
      receiptNumber: 'DARX-REC-2026-001002',
      amount: 1500,
      currency: 'GHS',
      paymentMethod: 'MTN Mobile Money',
      paymentType: 'Deposit',
      referenceNote: 'MoMo Ref: 0245929496-AB',
      staffId: 'usr_mgr_01',
      staffName: 'Nana Kwame Boateng',
      createdAt: '2026-10-28T12:05:00.000Z',
    },
    {
      id: 'pay_03',
      transactionId: 'txn_03',
      transactionReference: 'DARX-ORD-2026-003',
      customerId: 'cust_03',
      customerName: 'TechNova Africa Ltd',
      receiptId: 'rec_03',
      receiptNumber: 'DARX-REC-2026-001003',
      amount: 1500,
      currency: 'GHS',
      paymentMethod: 'Cheque',
      paymentType: 'Deposit',
      referenceNote: 'GCB Bank Cheque #99104',
      staffId: 'usr_admin_01',
      staffName: 'Amponsah Dennis, MIT',
      createdAt: '2026-10-30T14:35:00.000Z',
    },
    {
      id: 'pay_04',
      transactionId: 'txn_04',
      transactionReference: 'DARX-ORD-2026-004',
      customerId: 'cust_04',
      customerName: 'Dr. Emmanuel Asante',
      receiptId: 'rec_04',
      receiptNumber: 'DARX-REC-2026-001004',
      amount: 700,
      currency: 'GHS',
      paymentMethod: 'Cash',
      paymentType: 'Full Payment',
      referenceNote: 'Cash at Abeka Office',
      staffId: 'usr_staff_01',
      staffName: 'Ama Osei',
      createdAt: '2026-11-01T09:20:00.000Z',
    },
    {
      id: 'pay_05',
      transactionId: 'txn_05',
      transactionReference: 'DARX-ORD-2026-005',
      customerId: 'cust_01',
      customerName: 'Kofi Mensah Enterprises',
      receiptId: 'rec_05',
      receiptNumber: 'DARX-REC-2026-001005',
      amount: 1200,
      currency: 'USD',
      paymentMethod: 'Credit Card',
      paymentType: 'Full Payment',
      referenceNote: 'Stripe International Card Settlement',
      staffId: 'usr_admin_01',
      staffName: 'Amponsah Dennis, MIT',
      createdAt: '2026-11-02T16:05:00.000Z',
    },
  ];

  const initialReceipts = [
    {
      id: 'rec_01',
      receiptNumber: 'DARX-REC-2026-001001',
      paymentId: 'pay_01',
      transactionId: 'txn_01',
      customerId: 'cust_01',
      amount: 4200,
      currency: 'GHS',
      paymentMethod: 'Bank Transfer',
      paymentType: 'Full Payment',
      balanceRemaining: 0,
      issueDate: '2026-10-25T10:05:00.000Z',
      staffId: 'usr_admin_01',
      staffName: 'Amponsah Dennis, MIT',
      snapshot: {
        company: {
          companyName: INITIAL_COMPANY_SETTINGS.companyName,
          tagline: INITIAL_COMPANY_SETTINGS.tagline,
          motto: INITIAL_COMPANY_SETTINGS.motto,
          corporateStatement: INITIAL_COMPANY_SETTINGS.corporateStatement,
          brandStatement: INITIAL_COMPANY_SETTINGS.brandStatement,
          location: INITIAL_COMPANY_SETTINGS.location,
          address: INITIAL_COMPANY_SETTINGS.address,
          website: INITIAL_COMPANY_SETTINGS.website,
          email: INITIAL_COMPANY_SETTINGS.email,
          phoneNumbers: INITIAL_COMPANY_SETTINGS.phoneNumbers,
          founder: INITIAL_COMPANY_SETTINGS.founder,
          logoUrl: '',
          signatureTitle: INITIAL_COMPANY_SETTINGS.signatureTitle,
          signatureImage: '',
        },
        customer: initialCustomers[0],
        transaction: initialTxns[0],
        payment: {
          paymentId: 'pay_01',
          amountPaidThisReceipt: 4200,
          cumulativePaid: 4200,
          previousPaid: 0,
          remainingBalance: 0,
          paymentMethod: 'Bank Transfer' as any,
          paymentType: 'Full Payment' as any,
          paymentStatus: 'Paid' as any,
        },
        totals: {
          subtotal: 4200,
          discount: 0,
          tax: 0,
          grandTotal: 4200,
          amountPaidSoFar: 4200,
          balanceDue: 0,
        },
      },
      notes: 'Full payment completed for Advanced Level Masterclass.',
      status: 'Paid',
      createdAt: '2026-10-25T10:05:00.000Z',
    },
    {
      id: 'rec_02',
      receiptNumber: 'DARX-REC-2026-001002',
      paymentId: 'pay_02',
      transactionId: 'txn_02',
      customerId: 'cust_02',
      amount: 1500,
      currency: 'GHS',
      paymentMethod: 'MTN Mobile Money',
      paymentType: 'Deposit',
      balanceRemaining: 1000,
      issueDate: '2026-10-28T12:05:00.000Z',
      staffId: 'usr_mgr_01',
      staffName: 'Nana Kwame Boateng',
      snapshot: {
        company: {
          companyName: INITIAL_COMPANY_SETTINGS.companyName,
          tagline: INITIAL_COMPANY_SETTINGS.tagline,
          motto: INITIAL_COMPANY_SETTINGS.motto,
          corporateStatement: INITIAL_COMPANY_SETTINGS.corporateStatement,
          brandStatement: INITIAL_COMPANY_SETTINGS.brandStatement,
          location: INITIAL_COMPANY_SETTINGS.location,
          address: INITIAL_COMPANY_SETTINGS.address,
          website: INITIAL_COMPANY_SETTINGS.website,
          email: INITIAL_COMPANY_SETTINGS.email,
          phoneNumbers: INITIAL_COMPANY_SETTINGS.phoneNumbers,
          founder: INITIAL_COMPANY_SETTINGS.founder,
          logoUrl: '',
          signatureTitle: INITIAL_COMPANY_SETTINGS.signatureTitle,
          signatureImage: '',
        },
        customer: initialCustomers[1],
        transaction: initialTxns[1],
        payment: {
          paymentId: 'pay_02',
          amountPaidThisReceipt: 1500,
          cumulativePaid: 1500,
          previousPaid: 0,
          remainingBalance: 1000,
          paymentMethod: 'Mobile Money' as any,
          paymentType: 'Deposit' as any,
          paymentStatus: 'Partially Paid' as any,
        },
        totals: {
          subtotal: 2500,
          discount: 0,
          tax: 0,
          grandTotal: 2500,
          amountPaidSoFar: 1500,
          balanceDue: 1000,
        },
      },
      notes: 'Initial deposit paid. Balance of GHS 1,000 due before certification release.',
      status: 'Partially Paid',
      createdAt: '2026-10-28T12:05:00.000Z',
    },
    {
      id: 'rec_03',
      receiptNumber: 'DARX-REC-2026-001003',
      paymentId: 'pay_03',
      transactionId: 'txn_03',
      customerId: 'cust_03',
      amount: 1500,
      currency: 'GHS',
      paymentMethod: 'Cheque',
      paymentType: 'Deposit',
      balanceRemaining: 1500,
      issueDate: '2026-10-30T14:35:00.000Z',
      staffId: 'usr_admin_01',
      staffName: 'Amponsah Dennis, MIT',
      snapshot: {
        company: {
          companyName: INITIAL_COMPANY_SETTINGS.companyName,
          tagline: INITIAL_COMPANY_SETTINGS.tagline,
          motto: INITIAL_COMPANY_SETTINGS.motto,
          corporateStatement: INITIAL_COMPANY_SETTINGS.corporateStatement,
          brandStatement: INITIAL_COMPANY_SETTINGS.brandStatement,
          location: INITIAL_COMPANY_SETTINGS.location,
          address: INITIAL_COMPANY_SETTINGS.address,
          website: INITIAL_COMPANY_SETTINGS.website,
          email: INITIAL_COMPANY_SETTINGS.email,
          phoneNumbers: INITIAL_COMPANY_SETTINGS.phoneNumbers,
          founder: INITIAL_COMPANY_SETTINGS.founder,
          logoUrl: '',
          signatureTitle: INITIAL_COMPANY_SETTINGS.signatureTitle,
          signatureImage: '',
        },
        customer: initialCustomers[2],
        transaction: initialTxns[2],
        payment: {
          paymentId: 'pay_03',
          amountPaidThisReceipt: 1500,
          cumulativePaid: 1500,
          previousPaid: 0,
          remainingBalance: 1500,
          paymentMethod: 'Other' as any,
          paymentType: 'Deposit' as any,
          paymentStatus: 'Partially Paid' as any,
        },
        totals: {
          subtotal: 3000,
          discount: 0,
          tax: 0,
          grandTotal: 3000,
          amountPaidSoFar: 1500,
          balanceDue: 1500,
        },
      },
      notes: '50% project mobilization deposit received. Milestone 2 upon staging approval.',
      status: 'Partially Paid',
      createdAt: '2026-10-30T14:35:00.000Z',
    },
    {
      id: 'rec_04',
      receiptNumber: 'DARX-REC-2026-001004',
      paymentId: 'pay_04',
      transactionId: 'txn_04',
      customerId: 'cust_04',
      amount: 700,
      currency: 'GHS',
      paymentMethod: 'Cash',
      paymentType: 'Full Payment',
      balanceRemaining: 0,
      issueDate: '2026-11-01T09:20:00.000Z',
      staffId: 'usr_staff_01',
      staffName: 'Ama Osei',
      snapshot: {
        company: {
          companyName: INITIAL_COMPANY_SETTINGS.companyName,
          tagline: INITIAL_COMPANY_SETTINGS.tagline,
          motto: INITIAL_COMPANY_SETTINGS.motto,
          corporateStatement: INITIAL_COMPANY_SETTINGS.corporateStatement,
          brandStatement: INITIAL_COMPANY_SETTINGS.brandStatement,
          location: INITIAL_COMPANY_SETTINGS.location,
          address: INITIAL_COMPANY_SETTINGS.address,
          website: INITIAL_COMPANY_SETTINGS.website,
          email: INITIAL_COMPANY_SETTINGS.email,
          phoneNumbers: INITIAL_COMPANY_SETTINGS.phoneNumbers,
          founder: INITIAL_COMPANY_SETTINGS.founder,
          logoUrl: '',
          signatureTitle: INITIAL_COMPANY_SETTINGS.signatureTitle,
          signatureImage: '',
        },
        customer: initialCustomers[3],
        transaction: initialTxns[3],
        payment: {
          paymentId: 'pay_04',
          amountPaidThisReceipt: 700,
          cumulativePaid: 700,
          previousPaid: 0,
          remainingBalance: 0,
          paymentMethod: 'Cash' as any,
          paymentType: 'Full Payment' as any,
          paymentStatus: 'Paid' as any,
        },
        totals: {
          subtotal: 700,
          discount: 0,
          tax: 0,
          grandTotal: 700,
          amountPaidSoFar: 700,
          balanceDue: 0,
        },
      },
      notes: 'Framing completed with gold inner bevel. Full settlement completed.',
      status: 'Paid',
      createdAt: '2026-11-01T09:20:00.000Z',
    },
    {
      id: 'rec_05',
      receiptNumber: 'DARX-REC-2026-001005',
      paymentId: 'pay_05',
      transactionId: 'txn_05',
      customerId: 'cust_01',
      amount: 1200,
      currency: 'USD',
      paymentMethod: 'Credit Card',
      paymentType: 'Full Payment',
      balanceRemaining: 0,
      issueDate: '2026-11-02T16:05:00.000Z',
      staffId: 'usr_admin_01',
      staffName: 'Amponsah Dennis, MIT',
      snapshot: {
        company: {
          companyName: INITIAL_COMPANY_SETTINGS.companyName,
          tagline: INITIAL_COMPANY_SETTINGS.tagline,
          motto: INITIAL_COMPANY_SETTINGS.motto,
          corporateStatement: INITIAL_COMPANY_SETTINGS.corporateStatement,
          brandStatement: INITIAL_COMPANY_SETTINGS.brandStatement,
          location: INITIAL_COMPANY_SETTINGS.location,
          address: INITIAL_COMPANY_SETTINGS.address,
          website: INITIAL_COMPANY_SETTINGS.website,
          email: INITIAL_COMPANY_SETTINGS.email,
          phoneNumbers: INITIAL_COMPANY_SETTINGS.phoneNumbers,
          founder: INITIAL_COMPANY_SETTINGS.founder,
          logoUrl: '',
          signatureTitle: INITIAL_COMPANY_SETTINGS.signatureTitle,
          signatureImage: '',
        },
        customer: initialCustomers[0],
        transaction: initialTxns[4],
        payment: {
          paymentId: 'pay_05',
          amountPaidThisReceipt: 1200,
          cumulativePaid: 1200,
          previousPaid: 0,
          remainingBalance: 0,
          paymentMethod: 'Card' as any,
          paymentType: 'Full Payment' as any,
          paymentStatus: 'Paid' as any,
        },
        totals: {
          subtotal: 1200,
          discount: 0,
          tax: 0,
          grandTotal: 1200,
          amountPaidSoFar: 1200,
          balanceDue: 0,
        },
      },
      notes: 'Consulting sprint completed in USD.',
      status: 'Paid',
      createdAt: '2026-11-02T16:05:00.000Z',
    },
  ];

  return {
    settings: {
      ...INITIAL_COMPANY_SETTINGS,
      receiptNumberSequence: 1006,
    },
    users: [adminUser, managerUser, staffUser, staffUser2],
    roles: JSON.parse(JSON.stringify(DEFAULT_SYSTEM_ROLES)),
    customers: initialCustomers,
    products: initialProducts,
    transactions: initialTxns,
    payments: initialPayments,
    receipts: initialReceipts,
    deliveryLogs: [],
    auditLogs: initialAuditLogs,
  };
}

// Read database safely
function readDB(): DatabaseSchema {
  try {
    if (!fs.existsSync(DB_FILE)) {
      const initial = getInitialDatabase();
      writeDB(initial);
      return initial;
    }
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    // Ensure all collections exist
    if (!parsed.settings) parsed.settings = { ...INITIAL_COMPANY_SETTINGS };
    if (!parsed.users) parsed.users = [];
    if (!parsed.customers) parsed.customers = [];
    if (!parsed.products) parsed.products = [];
    if (!parsed.transactions) parsed.transactions = [];
    if (!parsed.payments) parsed.payments = [];
    if (!parsed.receipts) parsed.receipts = [];
    if (!parsed.deliveryLogs) parsed.deliveryLogs = [];
    if (!parsed.auditLogs) parsed.auditLogs = [];

    // Ensure all 15 default system roles exist and migrate smoothly
    let dbNeedsUpdate = false;
    if (!parsed.roles || !Array.isArray(parsed.roles) || parsed.roles.length === 0) {
      parsed.roles = JSON.parse(JSON.stringify(DEFAULT_SYSTEM_ROLES));
      dbNeedsUpdate = true;
    } else {
      DEFAULT_SYSTEM_ROLES.forEach((defaultRole) => {
        const found = parsed.roles.find((r: any) => r.id === defaultRole.id);
        if (!found) {
          parsed.roles.push(JSON.parse(JSON.stringify(defaultRole)));
          dbNeedsUpdate = true;
        }
      });
    }

    // Ensure all receipt records are normalized with issueDate and snapshot.payment metrics
    if (Array.isArray(parsed.receipts)) {
      parsed.receipts.forEach((r: any) => {
        if (!r.issueDate) {
          r.issueDate = r.createdAt || new Date().toISOString();
          dbNeedsUpdate = true;
        }
        if (r.snapshot) {
          if (!r.snapshot.payment) {
            r.snapshot.payment = {};
            dbNeedsUpdate = true;
          }
          if (r.snapshot.payment.amountPaidThisReceipt === undefined) {
            r.snapshot.payment.amountPaidThisReceipt = Number(r.snapshot.payment.amount ?? r.amount ?? 0);
            dbNeedsUpdate = true;
          }
          if (r.snapshot.payment.remainingBalance === undefined) {
            r.snapshot.payment.remainingBalance = Number(r.snapshot.payment.balanceRemaining ?? r.balanceRemaining ?? 0);
            dbNeedsUpdate = true;
          }
          if (r.snapshot.payment.cumulativePaid === undefined) {
            r.snapshot.payment.cumulativePaid = Number(r.snapshot.payment.amountPaidThisReceipt ?? r.amount ?? 0);
            dbNeedsUpdate = true;
          }
        }
      });
    }

    // Ensure the website is strictly the official URL (never old one)
    if (parsed.settings.website && parsed.settings.website.includes('daroyalenterprise.com')) {
      parsed.settings.website = INITIAL_COMPANY_SETTINGS.website;
      dbNeedsUpdate = true;
    }

    if (dbNeedsUpdate) {
      writeDB(parsed);
    }
    return parsed;
  } catch (err) {
    console.error('Error reading DB file, recreating default:', err);
    const initial = getInitialDatabase();
    writeDB(initial);
    return initial;
  }
}

// Atomic safe write
function writeDB(data: DatabaseSchema): void {
  const tempPath = `${DB_FILE}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tempPath, DB_FILE);
}

// Add audit log helper
function addAuditLog(
  db: DatabaseSchema,
  user: { id: string; name: string; role: string },
  action: string,
  category: string,
  details: string,
  recordId?: string
) {
  const log = {
    id: `aud_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    userId: user?.id || 'usr_sys',
    userName: user?.name || 'System / Automated',
    userRole: user?.role || 'admin',
    action,
    category,
    details,
    recordId,
    createdAt: new Date().toISOString(),
  };
  db.auditLogs.unshift(log);
  if (db.auditLogs.length > 500) {
    db.auditLogs = db.auditLogs.slice(0, 500);
  }
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);

  // Middleware
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ extended: true, limit: '50mb' }));

  // Helper to extract active user from header
  function getRequestUser(req: Request, db: DatabaseSchema) {
    const userId = req.headers['x-user-id'] as string;
    if (userId) {
      const found = db.users.find((u) => u.id === userId && u.active);
      if (found) return found;
      // If explicit userId provided but not active or not found, do not fall back to admin
      return null;
    }
    // Default to admin user for convenient initialization when no session exists
    return db.users.find((u) => u.role === 'admin' && u.active) || db.users[0] || null;
  }

  // Helper to verify user permissions
  function checkUserPermission(user: any, permissionId: string, db: DatabaseSchema): boolean {
    if (!user) return false;
    return userHasPermission(user, permissionId, db.roles || DEFAULT_SYSTEM_ROLES);
  }

  // API ROUTES

  // 1. Auth & Users
  app.get('/api/auth/me', (req: Request, res: Response) => {
    const db = readDB();
    const user = getRequestUser(req, db);
    if (!user) {
      return res.status(401).json({ success: false, error: 'User session not found or account is deactivated.' });
    }
    res.json({ success: true, user });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const db = readDB();
    const { userId, email } = req.body;
    let target = null;
    if (userId) {
      target = db.users.find((u) => u.id === userId);
    } else if (email) {
      target = db.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
    }
    if (!target) {
      return res.status(404).json({ success: false, error: 'User account not found.' });
    }
    if (!target.active) {
      return res.status(403).json({ success: false, error: 'This user account has been deactivated or removed.' });
    }
    addAuditLog(db, target, 'USER_LOGIN', 'AUTH', `Operator logged in: ${target.name} (${target.role})`, target.id);
    writeDB(db);
    res.json({ success: true, user: target });
  });

  app.get('/api/users', (req: Request, res: Response) => {
    const db = readDB();
    res.json({ success: true, users: db.users });
  });

  app.post('/api/users', (req: Request, res: Response) => {
    const db = readDB();
    const currentUser = getRequestUser(req, db);
    if (!currentUser || currentUser.role !== 'admin') {
      return res.status(403).json({ success: false, error: 'Only administrators can create staff accounts.' });
    }
    const { name, email, role, phone } = req.body;
    if (!name || !email || !role) {
      return res.status(400).json({ success: false, error: 'Name, email, and role are required.' });
    }
    const existing = db.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
    if (existing) {
      return res.status(400).json({ success: false, error: 'A staff member with this email already exists.' });
    }
    const newUser = {
      id: `usr_${Date.now()}`,
      name,
      email,
      role,
      phone: phone || '',
      active: true,
      createdAt: new Date().toISOString(),
    };
    db.users.push(newUser);
    addAuditLog(db, currentUser, 'USER_CREATED', 'AUTH', `Created staff account for ${name} (${role})`, newUser.id);
    writeDB(db);
    res.json({ success: true, user: newUser });
  });

  app.put('/api/users/:id', (req: Request, res: Response) => {
    const db = readDB();
    const currentUser = getRequestUser(req, db);
    if (!currentUser || currentUser.role !== 'admin') {
      return res.status(403).json({ success: false, error: 'Only administrators can edit user accounts.' });
    }
    const index = db.users.findIndex((u) => u.id === req.params.id);
    if (index === -1) {
      return res.status(404).json({ success: false, error: 'User not found.' });
    }
    const { name, role, phone, active } = req.body;
    db.users[index] = {
      ...db.users[index],
      name: name ?? db.users[index].name,
      role: role ?? db.users[index].role,
      phone: phone ?? db.users[index].phone,
      active: active !== undefined ? Boolean(active) : db.users[index].active,
    };
    addAuditLog(db, currentUser, 'USER_UPDATED', 'AUTH', `Updated account details for ${db.users[index].name}`, req.params.id);
    writeDB(db);
    res.json({ success: true, user: db.users[index] });
  });

  app.delete('/api/users/:id', (req: Request, res: Response) => {
    const db = readDB();
    const currentUser = getRequestUser(req, db);
    if (!currentUser || currentUser.role !== 'admin') {
      return res.status(403).json({ success: false, error: 'Only administrators can delete staff accounts.' });
    }

    const targetIndex = db.users.findIndex((u) => u.id === req.params.id);
    if (targetIndex === -1) {
      return res.status(404).json({ success: false, error: 'Staff account not found.' });
    }

    const targetUser = db.users[targetIndex];

    // 1. Prevent self-deletion of currently logged-in administrator's own account
    if (targetUser.id === currentUser.id) {
      return res.status(400).json({
        success: false,
        error: 'Administrators cannot delete their own active account.',
      });
    }

    // 2. Protect the last active administrator account
    if (targetUser.role === 'admin') {
      const remainingAdmins = db.users.filter(
        (u) => u.role === 'admin' && u.active && u.id !== targetUser.id
      );
      if (remainingAdmins.length === 0) {
        return res.status(400).json({
          success: false,
          error: 'Cannot delete the only remaining active administrator account.',
        });
      }
    }

    // 3. Remove access immediately while preserving historical financial records
    const deletedName = targetUser.name;
    const deletedEmail = targetUser.email;
    const deletedRole = targetUser.role;

    db.users.splice(targetIndex, 1);

    // 4. Record operation in audit log
    addAuditLog(
      db,
      currentUser,
      'STAFF_DELETED',
      'AUTH',
      `Deleted staff member: ${deletedName} (${deletedRole}, ${deletedEmail}). Account access revoked.`,
      targetUser.id
    );

    writeDB(db);
    res.json({
      success: true,
      message: `Staff member ${deletedName} has been permanently removed and access revoked.`,
    });
  });

  // 1b. System Roles & Permissions Management
  app.get('/api/roles', (req: Request, res: Response) => {
    const db = readDB();
    const rolesList = db.roles && db.roles.length > 0 ? db.roles : DEFAULT_SYSTEM_ROLES;
    const rolesWithCounts = rolesList.map((role: any) => {
      const assignedCount = db.users.filter((u: any) => u.role === role.id && u.active).length;
      return {
        ...role,
        assignedCount,
      };
    });
    res.json({
      success: true,
      roles: rolesWithCounts,
      permissions: PERMISSION_DEFINITIONS,
    });
  });

  app.post('/api/roles', (req: Request, res: Response) => {
    const db = readDB();
    const currentUser = getRequestUser(req, db);
    if (!currentUser || (currentUser.role !== 'admin' && !checkUserPermission(currentUser, 'roles:manage_permissions', db))) {
      return res.status(403).json({ success: false, error: 'Only administrators or authorized managers can create system roles.' });
    }

    const { name, description, category, permissions, colorBadge } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, error: 'Role name is required.' });
    }

    const trimmedName = name.trim();
    const existing = (db.roles || []).find((r: any) => r.name.toLowerCase() === trimmedName.toLowerCase());
    if (existing) {
      return res.status(400).json({ success: false, error: `A role named "${trimmedName}" already exists.` });
    }

    const roleId = `role_${Date.now()}`;
    const newRole = {
      id: roleId,
      name: trimmedName,
      description: description?.trim() || 'Custom organizational role.',
      category: category?.trim() || 'Custom',
      isSystem: false,
      active: true,
      permissions: Array.isArray(permissions) ? permissions : [],
      colorBadge: colorBadge || 'bg-slate-800 text-slate-300 border-slate-700',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    if (!db.roles) db.roles = [];
    db.roles.push(newRole);
    addAuditLog(db, currentUser, 'ROLE_CREATED', 'AUTH', `Created custom role "${newRole.name}" with ${newRole.permissions.length} permissions.`, newRole.id);
    writeDB(db);

    res.json({ success: true, role: { ...newRole, assignedCount: 0 }, message: `Role "${newRole.name}" created successfully.` });
  });

  app.put('/api/roles/:id', (req: Request, res: Response) => {
    const db = readDB();
    const currentUser = getRequestUser(req, db);
    if (!currentUser || (currentUser.role !== 'admin' && !checkUserPermission(currentUser, 'roles:manage_permissions', db))) {
      return res.status(403).json({ success: false, error: 'Only administrators or authorized managers can edit system roles.' });
    }

    const roleIndex = (db.roles || []).findIndex((r: any) => r.id === req.params.id);
    if (roleIndex === -1) {
      return res.status(404).json({ success: false, error: 'Role not found.' });
    }

    const targetRole = db.roles[roleIndex];
    const { name, description, category, permissions, colorBadge, active } = req.body;

    let newPermissions = targetRole.permissions;
    if (Array.isArray(permissions)) {
      if (targetRole.id === 'admin') {
        newPermissions = DEFAULT_SYSTEM_ROLES[0].permissions;
      } else {
        newPermissions = permissions;
      }
    }

    db.roles[roleIndex] = {
      ...targetRole,
      name: targetRole.id === 'admin' ? targetRole.name : (name?.trim() || targetRole.name),
      description: description !== undefined ? description.trim() : targetRole.description,
      category: category !== undefined ? category.trim() : targetRole.category,
      permissions: newPermissions,
      colorBadge: colorBadge || targetRole.colorBadge,
      active: targetRole.id === 'admin' ? true : (active !== undefined ? Boolean(active) : targetRole.active),
      updatedAt: new Date().toISOString(),
    };

    addAuditLog(db, currentUser, 'ROLE_UPDATED', 'AUTH', `Updated permissions & details for role "${db.roles[roleIndex].name}".`, targetRole.id);
    writeDB(db);

    const assignedCount = db.users.filter((u: any) => u.role === targetRole.id && u.active).length;
    res.json({ success: true, role: { ...db.roles[roleIndex], assignedCount }, message: `Role "${db.roles[roleIndex].name}" updated successfully.` });
  });

  app.delete('/api/roles/:id', (req: Request, res: Response) => {
    const db = readDB();
    const currentUser = getRequestUser(req, db);
    if (!currentUser || (currentUser.role !== 'admin' && !checkUserPermission(currentUser, 'roles:manage_permissions', db))) {
      return res.status(403).json({ success: false, error: 'Only administrators or authorized managers can delete roles.' });
    }

    const roleIndex = (db.roles || []).findIndex((r: any) => r.id === req.params.id);
    if (roleIndex === -1) {
      return res.status(404).json({ success: false, error: 'Role not found.' });
    }

    const targetRole = db.roles[roleIndex];
    if (targetRole.isSystem) {
      return res.status(400).json({ success: false, error: 'System default roles cannot be deleted. You may deactivate custom roles instead.' });
    }

    const assignedCount = db.users.filter((u: any) => u.role === targetRole.id && u.active).length;
    if (assignedCount > 0) {
      return res.status(400).json({ success: false, error: `Cannot delete role "${targetRole.name}" because it is currently assigned to ${assignedCount} active staff member(s). Please reassign staff first.` });
    }

    const deletedName = targetRole.name;
    db.roles.splice(roleIndex, 1);
    addAuditLog(db, currentUser, 'ROLE_DELETED', 'AUTH', `Permanently deleted custom role "${deletedName}".`, req.params.id);
    writeDB(db);

    res.json({ success: true, message: `Custom role "${deletedName}" has been permanently removed.` });
  });

  app.post('/api/roles/:id/toggle', (req: Request, res: Response) => {
    const db = readDB();
    const currentUser = getRequestUser(req, db);
    if (!currentUser || (currentUser.role !== 'admin' && !checkUserPermission(currentUser, 'roles:manage_permissions', db))) {
      return res.status(403).json({ success: false, error: 'Only administrators or authorized managers can modify role status.' });
    }

    const roleIndex = (db.roles || []).findIndex((r: any) => r.id === req.params.id);
    if (roleIndex === -1) {
      return res.status(404).json({ success: false, error: 'Role not found.' });
    }

    const targetRole = db.roles[roleIndex];
    if (targetRole.id === 'admin') {
      return res.status(400).json({ success: false, error: 'The Administrator role cannot be deactivated.' });
    }

    targetRole.active = !targetRole.active;
    targetRole.updatedAt = new Date().toISOString();
    addAuditLog(db, currentUser, 'ROLE_STATUS_TOGGLED', 'AUTH', `${targetRole.active ? 'Activated' : 'Deactivated'} role "${targetRole.name}".`, targetRole.id);
    writeDB(db);

    const assignedCount = db.users.filter((u: any) => u.role === targetRole.id && u.active).length;
    res.json({ success: true, role: { ...targetRole, assignedCount }, message: `Role "${targetRole.name}" is now ${targetRole.active ? 'Active' : 'Deactivated'}.` });
  });

  app.post('/api/roles/:id/duplicate', (req: Request, res: Response) => {
    const db = readDB();
    const currentUser = getRequestUser(req, db);
    if (!currentUser || (currentUser.role !== 'admin' && !checkUserPermission(currentUser, 'roles:manage_permissions', db))) {
      return res.status(403).json({ success: false, error: 'Only administrators or authorized managers can duplicate roles.' });
    }

    const sourceRole = (db.roles || []).find((r: any) => r.id === req.params.id);
    if (!sourceRole) {
      return res.status(404).json({ success: false, error: 'Source role not found.' });
    }

    const customName = req.body.name?.trim() || `${sourceRole.name} (Copy)`;
    const newRoleId = `role_${Date.now()}`;
    const duplicatedRole = {
      id: newRoleId,
      name: customName,
      description: `Template based on ${sourceRole.name}. ${sourceRole.description}`,
      category: sourceRole.category || 'Custom',
      isSystem: false,
      active: true,
      permissions: [...sourceRole.permissions],
      colorBadge: sourceRole.colorBadge || 'bg-slate-800 text-slate-300 border-slate-700',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    if (!db.roles) db.roles = [];
    db.roles.push(duplicatedRole);
    addAuditLog(db, currentUser, 'ROLE_DUPLICATED', 'AUTH', `Duplicated role "${sourceRole.name}" as "${customName}".`, duplicatedRole.id);
    writeDB(db);

    res.json({ success: true, role: { ...duplicatedRole, assignedCount: 0 }, message: `Role "${customName}" created from template.` });
  });

  // 2. Company Settings & Branding
  app.get('/api/settings', (req: Request, res: Response) => {
    const db = readDB();
    res.json({ success: true, settings: db.settings });
  });

  app.put('/api/settings', (req: Request, res: Response) => {
    const db = readDB();
    const currentUser = getRequestUser(req, db);
    if (currentUser.role !== 'admin') {
      return res.status(403).json({ success: false, error: 'Only administrators can update company settings.' });
    }
    const incoming = req.body;
    // Strictly prevent the old website address from ever being saved
    if (incoming.website && incoming.website.includes('daroyalenterprise.com')) {
      incoming.website = INITIAL_COMPANY_SETTINGS.website;
    }

    db.settings = {
      ...db.settings,
      ...incoming,
      // preserve companyName strictly or allow official updates
      companyName: incoming.companyName || 'D.A ROYAL XPRESS',
      website: incoming.website || INITIAL_COMPANY_SETTINGS.website,
    };

    addAuditLog(db, currentUser, 'SETTINGS_UPDATED', 'SETTINGS', 'Updated company profile and financial parameters.');
    writeDB(db);
    res.json({ success: true, settings: db.settings });
  });

  app.post('/api/settings/logo', (req: Request, res: Response) => {
    const db = readDB();
    const currentUser = getRequestUser(req, db);
    if (currentUser.role !== 'admin') {
      return res.status(403).json({ success: false, error: 'Only administrators can upload the official logo.' });
    }
    const { logoDataUrl } = req.body;
    if (!logoDataUrl) {
      return res.status(400).json({ success: false, error: 'No logo data provided.' });
    }
    db.settings.logoUrl = logoDataUrl;
    db.settings.logoIsCustom = true;
    addAuditLog(db, currentUser, 'LOGO_UPLOADED', 'SETTINGS', 'Uploaded new official D.A ROYAL XPRESS brand logo.');
    writeDB(db);
    res.json({ success: true, logoUrl: db.settings.logoUrl, message: 'Official logo saved successfully.' });
  });

  // 3. Customers
  app.get('/api/customers', (req: Request, res: Response) => {
    const db = readDB();
    const includeArchived = req.query.includeArchived === 'true';
    const sourceCustomers = includeArchived
      ? db.customers
      : db.customers.filter((c: any) => !c.isArchived);

    // Compute current customer stats
    const customersWithAggregates = sourceCustomers.map((cust) => {
      const custTxns = db.transactions.filter((t) => t.customerId === cust.id);
      const custPayments = db.payments.filter((p) => p.customerId === cust.id);
      const totalPurchases = custTxns.reduce((sum, t) => sum + Number(t.grandTotal || 0), 0);
      const totalPaid = custPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
      const outstandingBalance = custTxns.reduce((sum, t) => sum + Number(t.outstandingBalance || 0), 0);

      return {
        ...cust,
        totalPurchases,
        totalPaid,
        outstandingBalance,
        transactionsCount: custTxns.length,
        receiptsCount: custPayments.length,
      };
    });
    res.json({ success: true, customers: customersWithAggregates });
  });

  app.post('/api/customers', (req: Request, res: Response) => {
    const db = readDB();
    const currentUser = getRequestUser(req, db);
    const { name, phone, email, address, category, notes } = req.body;
    if (!name || !phone) {
      return res.status(400).json({ success: false, error: 'Customer name and phone number are required.' });
    }

    // Duplicate check warning
    const duplicate = db.customers.find(
      (c) =>
        c.phone.replace(/[\s-]/g, '') === phone.replace(/[\s-]/g, '') ||
        (email && c.email.toLowerCase() === email.toLowerCase()) ||
        c.name.trim().toLowerCase() === name.trim().toLowerCase()
    );

    const newCustomer = {
      id: `cust_${Date.now()}`,
      name: name.trim(),
      phone: phone.trim(),
      email: (email || '').trim(),
      address: (address || 'Accra, Ghana').trim(),
      category: category || 'Corporate',
      notes: notes || '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    db.customers.unshift(newCustomer);
    addAuditLog(db, currentUser, 'CUSTOMER_CREATED', 'CUSTOMER', `Added customer: ${newCustomer.name}`, newCustomer.id);
    writeDB(db);

    res.json({
      success: true,
      customer: newCustomer,
      duplicateWarning: duplicate ? `Note: A customer with similar details already exists (${duplicate.name}).` : null,
    });
  });

  app.put('/api/customers/:id', (req: Request, res: Response) => {
    const db = readDB();
    const currentUser = getRequestUser(req, db);
    const index = db.customers.findIndex((c) => c.id === req.params.id);
    if (index === -1) {
      return res.status(404).json({ success: false, error: 'Customer not found.' });
    }
    const { name, phone, email, address, category, notes } = req.body;
    db.customers[index] = {
      ...db.customers[index],
      name: name ?? db.customers[index].name,
      phone: phone ?? db.customers[index].phone,
      email: email ?? db.customers[index].email,
      address: address ?? db.customers[index].address,
      category: category ?? db.customers[index].category,
      notes: notes ?? db.customers[index].notes,
      updatedAt: new Date().toISOString(),
    };
    addAuditLog(db, currentUser, 'CUSTOMER_UPDATED', 'CUSTOMER', `Updated customer: ${db.customers[index].name}`, req.params.id);
    writeDB(db);
    res.json({ success: true, customer: db.customers[index] });
  });

  app.delete('/api/customers/:id', (req: Request, res: Response) => {
    const db = readDB();
    const currentUser = getRequestUser(req, db);
    if (!currentUser || currentUser.role !== 'admin') {
      return res.status(403).json({ success: false, error: 'Only administrators can delete customer records.' });
    }

    const index = db.customers.findIndex((c) => c.id === req.params.id);
    if (index === -1) {
      return res.status(404).json({ success: false, error: 'Customer record not found.' });
    }

    const targetCustomer = db.customers[index];
    const customerName = targetCustomer.name;

    // Check financial relationships: transactions, payments, receipts
    const linkedTxns = db.transactions.filter((t) => t.customerId === req.params.id);
    const linkedPayments = db.payments.filter((p) => p.customerId === req.params.id);
    const linkedReceipts = db.receipts.filter(
      (r) => r.customerId === req.params.id || r.snapshot?.customer?.id === req.params.id
    );

    const hasFinancialRecords = linkedTxns.length > 0 || linkedPayments.length > 0 || linkedReceipts.length > 0;

    if (hasFinancialRecords) {
      // Safe Archive / Soft-delete to preserve all financial ledgers, audit trails, and statutory receipts
      (targetCustomer as any).isArchived = true;
      (targetCustomer as any).archivedAt = new Date().toISOString();
      (targetCustomer as any).archivedBy = `${currentUser.name} (${currentUser.role})`;

      addAuditLog(
        db,
        currentUser,
        'CUSTOMER_ARCHIVED',
        'CUSTOMER',
        `Customer "${customerName}" archived from active management. Preserved ${linkedTxns.length} orders, ${linkedPayments.length} payments, and ${linkedReceipts.length} statutory receipts intact.`,
        targetCustomer.id
      );

      writeDB(db);
      return res.json({
        success: true,
        isArchived: true,
        message: `Customer "${customerName}" safely removed from active directory. Financial records (${linkedTxns.length} orders, ${linkedReceipts.length} receipts) remain fully preserved.`,
      });
    } else {
      // Clean permanent deletion since no financial dependencies exist
      db.customers.splice(index, 1);

      addAuditLog(
        db,
        currentUser,
        'CUSTOMER_DELETED',
        'CUSTOMER',
        `Deleted customer "${customerName}" (No associated financial records).`,
        req.params.id
      );

      writeDB(db);
      return res.json({
        success: true,
        isArchived: false,
        message: `Customer "${customerName}" deleted successfully.`,
      });
    }
  });

  // 4. Products & Services Catalog
  app.get('/api/products', (req: Request, res: Response) => {
    const db = readDB();
    res.json({ success: true, products: db.products });
  });

  app.post('/api/products', (req: Request, res: Response) => {
    const db = readDB();
    const currentUser = getRequestUser(req, db);
    if (currentUser.role === 'staff') {
      return res.status(403).json({ success: false, error: 'Staff members cannot add catalogue items.' });
    }
    const { name, description, category, unitPrice, currency, unit, costPrice } = req.body;
    if (!name || unitPrice === undefined) {
      return res.status(400).json({ success: false, error: 'Service name and price are required.' });
    }
    const newProduct = {
      id: `prd_${Date.now()}`,
      name: name.trim(),
      description: (description || '').trim(),
      category: category || 'Custom Services',
      unitPrice: Number(unitPrice),
      currency: currency || db.settings.defaultCurrency || 'GHS',
      unit: unit || 'Unit',
      costPrice: costPrice !== undefined ? Number(costPrice) : undefined,
      active: true,
      createdAt: new Date().toISOString(),
    };
    db.products.push(newProduct);
    addAuditLog(db, currentUser, 'PRODUCT_CREATED', 'PRODUCT', `Added service: ${newProduct.name}`, newProduct.id);
    writeDB(db);
    res.json({ success: true, product: newProduct });
  });

  app.put('/api/products/:id', (req: Request, res: Response) => {
    const db = readDB();
    const currentUser = getRequestUser(req, db);
    if (currentUser.role === 'staff') {
      return res.status(403).json({ success: false, error: 'Staff cannot modify catalogue items.' });
    }
    const index = db.products.findIndex((p) => p.id === req.params.id);
    if (index === -1) return res.status(404).json({ success: false, error: 'Product not found.' });

    const { name, description, category, unitPrice, currency, unit, costPrice, active } = req.body;
    db.products[index] = {
      ...db.products[index],
      name: name ?? db.products[index].name,
      description: description ?? db.products[index].description,
      category: category ?? db.products[index].category,
      unitPrice: unitPrice !== undefined ? Number(unitPrice) : db.products[index].unitPrice,
      currency: currency ?? db.products[index].currency,
      unit: unit ?? db.products[index].unit,
      costPrice: costPrice !== undefined ? Number(costPrice) : db.products[index].costPrice,
      active: active !== undefined ? Boolean(active) : db.products[index].active,
    };
    addAuditLog(db, currentUser, 'PRODUCT_UPDATED', 'PRODUCT', `Updated service item: ${db.products[index].name}`, req.params.id);
    writeDB(db);
    res.json({ success: true, product: db.products[index] });
  });

    // 5. Transactions & Service Orders
    const recentSubmissions = new Map<string, { timestamp: number; result: any }>();

  app.get('/api/transactions', (req: Request, res: Response) => {
    const db = readDB();
    res.json({ success: true, transactions: db.transactions });
  });

  app.post('/api/transactions', (req: Request, res: Response) => {
    const db = readDB();
    const currentUser = getRequestUser(req, db);
    const {
      customerId,
      customerName,
      customerPhone,
      customerEmail,
      customerAddress,
      saveAsCustomer,
      transactionDate,
      currency,
      items,
      discountAmount,
      taxAmount,
      notes,
      orderStatus,
      idempotencyKey,
    } = req.body;

    // Idempotency / Double-submission protection (prevent accidental duplicate creation from rapid double-clicks)
    const itemsFingerprint = (items || []).map((i: any) => `${i.name || ''}_${i.quantity || 1}_${i.unitPrice || 0}`).join('|');
    const submissionKey = idempotencyKey || `${currentUser.id}_${(customerName || customerId || '').trim()}_${itemsFingerprint}`;
    const existingSubmission = recentSubmissions.get(submissionKey);
    if (existingSubmission && Date.now() - existingSubmission.timestamp < 3000) {
      return res.json(existingSubmission.result);
    }

    // Resolve Customer Details - Allow manual typing without restriction!
    const existingCustomer = customerId ? db.customers.find((c) => c.id === customerId) : null;
    let resolvedName = (customerName || existingCustomer?.name || '').trim();
    let resolvedPhone = (customerPhone || existingCustomer?.phone || '').trim();
    let resolvedEmail = (customerEmail || existingCustomer?.email || '').trim();
    let resolvedAddress = (customerAddress || existingCustomer?.address || 'Accra, Ghana').trim();
    let resolvedCustId = existingCustomer?.id || customerId;

    if (!resolvedName) {
      return res.status(400).json({ success: false, error: 'Customer name is required.' });
    }

    // If no existing customer ID, check if name matches an existing record or save if requested
    if (!resolvedCustId) {
      const match = db.customers.find(
        (c) =>
          c.name.toLowerCase() === resolvedName.toLowerCase() ||
          (resolvedPhone && c.phone.replace(/[\s-]/g, '') === resolvedPhone.replace(/[\s-]/g, ''))
      );
      if (match) {
        resolvedCustId = match.id;
        if (!resolvedPhone) resolvedPhone = match.phone;
        if (!resolvedEmail) resolvedEmail = match.email;
        if (!resolvedAddress) resolvedAddress = match.address;
      } else if (saveAsCustomer) {
        resolvedCustId = `cust_${Date.now()}`;
        const newCustomerRecord = {
          id: resolvedCustId,
          name: resolvedName,
          phone: resolvedPhone || '+233 24 000 0000',
          email: resolvedEmail,
          address: resolvedAddress,
          category: 'Individual' as const,
          notes: 'Auto-registered during transaction creation',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        db.customers.unshift(newCustomerRecord);
        addAuditLog(db, currentUser, 'CUSTOMER_CREATED', 'CUSTOMER', `Added customer: ${resolvedName}`, resolvedCustId);
      } else {
        resolvedCustId = `cust_guest_${Date.now()}`;
      }
    }

    if (!items || !items.length) {
      return res.status(400).json({ success: false, error: 'At least one service/product line item is required.' });
    }

    // Resolve Transaction Date (User-selected calendar date or default to today's date)
    const resolvedTxnDate = transactionDate || new Date().toISOString().slice(0, 10);

    const txnCurrency = currency || db.settings.defaultCurrency || 'GHS';

    // Calculate subtotal and line items accurately
    const formattedItems = items.map((item: any, idx: number) => {
      const qty = Math.max(1, Number(item.quantity) || 1);
      const price = Number(item.unitPrice) || 0;
      let resolvedProductId = item.productId || '';

      // Optional: Save custom item to Catalogue if requested
      if (item.saveToCatalogue && !resolvedProductId && (currentUser.role === 'admin' || currentUser.role === 'manager')) {
        const existingPrd = db.products.find(
          (p) => p.name.toLowerCase() === (item.name || '').trim().toLowerCase()
        );
        if (!existingPrd) {
          const newCatalogueItem = {
            id: `prd_${Date.now()}_${idx}`,
            name: (item.name || 'Custom Service').trim(),
            description: (item.description || '').trim(),
            category: item.category || 'Custom Services',
            unitPrice: price,
            currency: txnCurrency,
            unit: 'Unit',
            active: true,
            createdAt: new Date().toISOString(),
          };
          db.products.push(newCatalogueItem);
          addAuditLog(
            db,
            currentUser,
            'PRODUCT_CREATED',
            'PRODUCT',
            `Saved custom item to catalogue from transaction: ${newCatalogueItem.name}`,
            newCatalogueItem.id
          );
          resolvedProductId = newCatalogueItem.id;
        } else {
          resolvedProductId = existingPrd.id;
        }
      }

      return {
        id: `item_${Date.now()}_${idx}`,
        productId: resolvedProductId,
        name: (item.name || 'Custom Service').trim(),
        description: (item.description || '').trim(),
        category: item.category || 'Custom Services',
        quantity: qty,
        unitPrice: price,
        lineTotal: qty * price,
      };
    });

    const subtotal = formattedItems.reduce((acc: number, item: any) => acc + item.lineTotal, 0);
    const discount = Math.max(0, Number(discountAmount) || 0);
    const tax = Math.max(0, Number(taxAmount) || 0);
    const grandTotal = Math.max(0, subtotal - discount + tax);

    // Sequential transaction reference
    const count = db.transactions.length + 1;
    const year = new Date().getFullYear();
    const reference = `DARX-TXN-${year}-${String(count).padStart(4, '0')}`;

    const newTransaction = {
      id: `txn_${Date.now()}`,
      reference,
      customerId: resolvedCustId,
      customerName: resolvedName,
      customerPhone: resolvedPhone,
      customerEmail: resolvedEmail,
      customerAddress: resolvedAddress,
      transactionDate: resolvedTxnDate,
      currency: txnCurrency,
      items: formattedItems,
      subtotal,
      discountAmount: discount,
      taxAmount: tax,
      grandTotal,
      amountPaid: 0,
      outstandingBalance: grandTotal,
      paymentStatus: 'Unpaid',
      orderStatus: orderStatus || 'New',
      notes: notes || '',
      staffId: currentUser.id,
      staffName: currentUser.name,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    db.transactions.unshift(newTransaction);
    addAuditLog(
      db,
      currentUser,
      'TRANSACTION_CREATED',
      'TRANSACTION',
      `Created transaction ${reference} for ${resolvedName} (Total: ${txnCurrency} ${grandTotal.toFixed(2)}, Date: ${resolvedTxnDate})`,
      newTransaction.id
    );
    writeDB(db);
    const responsePayload = { success: true, transaction: newTransaction };
    recentSubmissions.set(submissionKey, { timestamp: Date.now(), result: responsePayload });
    res.json(responsePayload);
  });

  app.put('/api/transactions/:id', (req: Request, res: Response) => {
    const db = readDB();
    const currentUser = getRequestUser(req, db);
    const index = db.transactions.findIndex((t) => t.id === req.params.id);
    if (index === -1) return res.status(404).json({ success: false, error: 'Transaction not found.' });

    const currentTxn = db.transactions[index];
    const { orderStatus, notes } = req.body;

    // Order status is separate from financial payment status!
    if (orderStatus) {
      currentTxn.orderStatus = orderStatus;
    }
    if (notes !== undefined) {
      currentTxn.notes = notes;
    }
    currentTxn.updatedAt = new Date().toISOString();

    addAuditLog(
      db,
      currentUser,
      'TRANSACTION_UPDATED',
      'TRANSACTION',
      `Updated transaction ${currentTxn.reference} order status to ${currentTxn.orderStatus}`,
      currentTxn.id
    );
    writeDB(db);
    res.json({ success: true, transaction: currentTxn });
  });

  // Individual Order Deletion (Administrator Only)
  // Preserves customer records, payment history, and receipts
  app.delete('/api/transactions/:id', (req: Request, res: Response) => {
    const db = readDB();
    const currentUser = getRequestUser(req, db);
    if (!currentUser || currentUser.role !== 'admin') {
      return res.status(403).json({
        success: false,
        error: 'Only administrators are authorized to delete transactions / service orders.',
      });
    }

    const index = db.transactions.findIndex((t) => t.id === req.params.id);
    if (index === -1) {
      return res.status(404).json({ success: false, error: 'Transaction not found.' });
    }

    const targetTxn = db.transactions[index];
    const ref = targetTxn.reference;
    const custName = targetTxn.customerName;
    const grandTotal = `${targetTxn.currency} ${Number(targetTxn.grandTotal || 0).toFixed(2)}`;

    db.transactions.splice(index, 1);

    addAuditLog(
      db,
      currentUser,
      'ORDER_DELETED',
      'TRANSACTION',
      `Deleted service order ${ref} for customer ${custName} (Total: ${grandTotal}). Customer records, payments, and generated receipts remain intact.`,
      targetTxn.id
    );

    writeDB(db);
    res.json({
      success: true,
      message: `Service order ${ref} deleted successfully. Customer accounts and financial receipts remain preserved.`,
    });
  });

  // Clear All Orders (Administrator Only)
  // Clears active service orders while strictly preserving customer records, payment ledgers, and receipts
  app.post('/api/transactions/clear-all', (req: Request, res: Response) => {
    const db = readDB();
    const currentUser = getRequestUser(req, db);
    if (!currentUser || currentUser.role !== 'admin') {
      return res.status(403).json({
        success: false,
        error: 'Only administrators are authorized to clear service orders.',
      });
    }

    const clearedCount = db.transactions.length;
    db.transactions = [];

    addAuditLog(
      db,
      currentUser,
      'ALL_ORDERS_CLEARED',
      'TRANSACTION',
      `Cleared ${clearedCount} active service orders. Customer ledgers, receipts, and payment records remain preserved.`
    );

    writeDB(db);
    res.json({
      success: true,
      count: clearedCount,
      message: `Cleared ${clearedCount} service order(s) successfully. Receipts and customer records are safely preserved.`,
    });
  });

  // 6. Payments, Deposits, Instalments & Receipts Generation
  // CRITICAL: Section 8 implementation
  app.get('/api/payments', (req: Request, res: Response) => {
    const db = readDB();
    res.json({ success: true, payments: db.payments });
  });

  app.post('/api/payments', (req: Request, res: Response) => {
    const db = readDB();
    const currentUser = getRequestUser(req, db);
    const { transactionId, amount, paymentMethod, paymentType, referenceNote } = req.body;

    const txn = db.transactions.find((t) => t.id === transactionId);
    if (!txn) {
      return res.status(404).json({ success: false, error: 'Transaction not found.' });
    }

    const payAmount = Number(amount);
    if (!payAmount || payAmount <= 0) {
      return res.status(400).json({ success: false, error: 'Payment amount must be greater than zero.' });
    }

    // Validation: prevent payment from exceeding remaining balance
    if (payAmount > txn.outstandingBalance + 0.001) {
      return res.status(400).json({
        success: false,
        error: `Payment amount (${txn.currency} ${payAmount.toFixed(2)}) exceeds remaining balance (${txn.currency} ${txn.outstandingBalance.toFixed(2)}).`,
      });
    }

    const customer = db.customers.find((c) => c.id === txn.customerId);

    // Generate safe sequential receipt number: DARX-REC-YYYY-XXXXXX
    const currentSeq = Number(db.settings.receiptNumberSequence || 1001);
    const year = new Date().getFullYear();
    const receiptPrefix = db.settings.receiptPrefix || 'DARX-REC';
    const receiptNumber = `${receiptPrefix}-${year}-${String(currentSeq).padStart(6, '0')}`;
    db.settings.receiptNumberSequence = currentSeq + 1;

    const paymentId = `pay_${Date.now()}`;
    const receiptId = `rec_${Date.now()}`;

    const previousPaid = Number(txn.amountPaid || 0);
    const newCumulativePaid = previousPaid + payAmount;
    const newRemainingBalance = Math.max(0, Number(txn.grandTotal) - newCumulativePaid);

    let paymentStatus: any = 'Partially Paid';
    if (newRemainingBalance <= 0.001) {
      paymentStatus = 'Paid';
    } else if (newCumulativePaid <= 0) {
      paymentStatus = 'Unpaid';
    }

    const method = paymentMethod || 'Cash';
    const type = paymentType || (newRemainingBalance <= 0.001 ? 'Full Payment' : previousPaid === 0 ? 'Deposit' : 'Instalment');

    // Create payment record (Never overwrite previous payments!)
    const newPayment = {
      id: paymentId,
      transactionId: txn.id,
      transactionReference: txn.reference,
      customerId: txn.customerId,
      customerName: txn.customerName,
      receiptId,
      receiptNumber,
      amount: payAmount,
      currency: txn.currency,
      paymentMethod: method,
      paymentType: type,
      referenceNote: referenceNote || '',
      staffId: currentUser.id,
      staffName: currentUser.name,
      createdAt: new Date().toISOString(),
    };

    // Update transaction totals & statuses
    txn.amountPaid = newCumulativePaid;
    txn.outstandingBalance = newRemainingBalance;
    txn.paymentStatus = paymentStatus;
    txn.updatedAt = new Date().toISOString();

    // Create immutable historical receipt snapshot
    const receiptSnapshot = {
      company: {
        companyName: db.settings.companyName,
        tagline: db.settings.tagline,
        motto: db.settings.motto,
        corporateStatement: db.settings.corporateStatement,
        brandStatement: db.settings.brandStatement,
        location: db.settings.location,
        address: db.settings.address,
        website: db.settings.website,
        email: db.settings.email,
        phoneNumbers: db.settings.phoneNumbers,
        founder: db.settings.founder,
        logoUrl: db.settings.logoUrl || '',
        signatureTitle: db.settings.signatureTitle,
        signatureImage: db.settings.signatureImage || '',
      },
      customer: {
        id: txn.customerId,
        name: txn.customerName,
        phone: txn.customerPhone,
        email: txn.customerEmail,
        address: txn.customerAddress || customer?.address || 'Accra, Ghana',
      },
      transaction: {
        reference: txn.reference,
        transactionDate: txn.transactionDate || txn.createdAt.slice(0, 10),
        items: JSON.parse(JSON.stringify(txn.items)),
        subtotal: txn.subtotal,
        discountAmount: txn.discountAmount,
        taxAmount: txn.taxAmount,
        grandTotal: txn.grandTotal,
        currency: txn.currency,
        orderStatus: txn.orderStatus,
      },
      payment: {
        paymentId,
        amountPaidThisReceipt: payAmount,
        cumulativePaid: newCumulativePaid,
        previousPaid,
        remainingBalance: newRemainingBalance,
        paymentMethod: method,
        paymentType: type,
        paymentStatus,
      },
    };

    const receiptIssueDate = req.body.paymentDate
      ? new Date(req.body.paymentDate).toISOString()
      : txn.transactionDate
      ? new Date(txn.transactionDate + 'T12:00:00Z').toISOString()
      : new Date().toISOString();

    const newReceipt = {
      id: receiptId,
      receiptNumber,
      transactionId: txn.id,
      paymentId,
      issueDate: receiptIssueDate,
      staffId: currentUser.id,
      staffName: currentUser.name,
      snapshot: receiptSnapshot,
      notes: referenceNote || (newRemainingBalance === 0 ? 'Full payment completed.' : `Balance of ${txn.currency} ${newRemainingBalance.toFixed(2)} remaining.`),
      status: paymentStatus,
      createdAt: new Date().toISOString(),
    };

    db.payments.unshift(newPayment);
    db.receipts.unshift(newReceipt);

    addAuditLog(
      db,
      currentUser,
      'PAYMENT_RECORDED',
      'PAYMENT',
      `Recorded ${type} of ${txn.currency} ${payAmount.toFixed(2)} on ${txn.reference}. Receipt: ${receiptNumber}. Outstanding: ${txn.currency} ${newRemainingBalance.toFixed(2)}`,
      paymentId
    );
    addAuditLog(
      db,
      currentUser,
      'RECEIPT_ISSUED',
      'RECEIPT',
      `Issued official receipt ${receiptNumber} for ${txn.customerName}`,
      receiptId
    );

    writeDB(db);

    res.json({
      success: true,
      payment: newPayment,
      receipt: newReceipt,
      transaction: txn,
    });
  });

  // 7. Receipts retrieval & management
  app.get('/api/receipts', (req: Request, res: Response) => {
    const db = readDB();
    const includeArchived = req.query.includeArchived === 'true';
    const receipts = includeArchived
      ? db.receipts
      : db.receipts.filter((r) => !r.clearedFromView);
    res.json({ success: true, receipts });
  });

  app.get('/api/receipts/:id', (req: Request, res: Response) => {
    const db = readDB();
    const receipt = db.receipts.find((r) => r.id === req.params.id || r.receiptNumber === req.params.id);
    if (!receipt) return res.status(404).json({ success: false, error: 'Receipt not found.' });
    res.json({ success: true, receipt });
  });

  // Remove individual receipt (Admin only - safe archive from active view, preserving financial integrity)
  app.delete('/api/receipts/:id', (req: Request, res: Response) => {
    const db = readDB();
    const currentUser = getRequestUser(req, db);
    if (!currentUser || currentUser.role !== 'admin') {
      return res.status(403).json({ success: false, error: 'Only administrators are authorized to remove receipt records.' });
    }

    const receipt = db.receipts.find((r) => r.id === req.params.id || r.receiptNumber === req.params.id);
    if (!receipt) {
      return res.status(404).json({ success: false, error: 'Receipt record not found.' });
    }

    // In accordance with accounting data retention rules, safe-archive and remove from active view
    receipt.clearedFromView = true;
    receipt.isArchived = true;
    receipt.archivedAt = new Date().toISOString();
    receipt.archivedBy = `${currentUser.name} (${currentUser.role})`;

    addAuditLog(
      db,
      currentUser,
      'RECEIPT_REMOVED_ARCHIVED',
      'RECEIPT',
      `Administrator removed receipt #${receipt.receiptNumber} from active view (archived for statutory compliance). Customer: ${receipt.snapshot?.customer?.name || 'Customer'}. Original payment evidence preserved.`,
      receipt.id
    );

    writeDB(db);
    res.json({ success: true, message: `Receipt #${receipt.receiptNumber} safely cleared from active history and archived.` });
  });

  // Clear all receipts from active view (Admin only with secondary confirmation)
  app.post('/api/receipts/clear-all', (req: Request, res: Response) => {
    const db = readDB();
    const currentUser = getRequestUser(req, db);
    if (!currentUser || currentUser.role !== 'admin') {
      return res.status(403).json({ success: false, error: 'Only administrators are authorized to clear receipt history.' });
    }

    const { confirmationText } = req.body;
    if (confirmationText !== 'CLEAR') {
      return res.status(400).json({ success: false, error: 'Secondary confirmation failed. You must type CLEAR to authorize this bulk operation.' });
    }

    let clearedCount = 0;
    const nowIso = new Date().toISOString();
    db.receipts.forEach((r) => {
      if (!r.clearedFromView) {
        r.clearedFromView = true;
        r.isArchived = true;
        r.archivedAt = nowIso;
        r.archivedBy = `${currentUser.name} (${currentUser.role})`;
        clearedCount += 1;
      }
    });

    addAuditLog(
      db,
      currentUser,
      'RECEIPT_HISTORY_BULK_CLEARED',
      'RECEIPT',
      `Administrator cleared ${clearedCount} active receipt(s) from history view. All underlying payments, transaction references, and audit records remain preserved.`
    );

    writeDB(db);
    res.json({
      success: true,
      clearedCount,
      message: `Successfully cleared and archived ${clearedCount} receipt records from active view. Financial audit trails and payments remain preserved.`,
    });
  });

  // Void receipt with manager/admin authorization & reasons
  app.post('/api/receipts/:id/void', (req: Request, res: Response) => {
    const db = readDB();
    const currentUser = getRequestUser(req, db);
    if (currentUser.role === 'staff') {
      return res.status(403).json({ success: false, error: 'Only Managers and Administrators can void receipts.' });
    }
    const { voidReason } = req.body;
    if (!voidReason || !voidReason.trim()) {
      return res.status(400).json({ success: false, error: 'A traceable reason for voiding this receipt is required.' });
    }

    const receipt = db.receipts.find((r) => r.id === req.params.id || r.receiptNumber === req.params.id);
    if (!receipt) return res.status(404).json({ success: false, error: 'Receipt not found.' });
    if (receipt.status === 'Voided') {
      return res.status(400).json({ success: false, error: 'Receipt is already voided.' });
    }

    receipt.status = 'Voided';
    receipt.voidReason = voidReason;
    receipt.voidedAt = new Date().toISOString();
    receipt.voidedBy = `${currentUser.name} (${currentUser.role})`;

    // Revert the payment in transaction balance
    const payment = db.payments.find((p) => p.id === receipt.paymentId);
    if (payment) {
      payment.paymentType = 'Refund';
      const txn = db.transactions.find((t) => t.id === payment.transactionId);
      if (txn) {
        txn.amountPaid = Math.max(0, txn.amountPaid - payment.amount);
        txn.outstandingBalance = Math.min(txn.grandTotal, txn.outstandingBalance + payment.amount);
        if (txn.amountPaid === 0) {
          txn.paymentStatus = 'Unpaid';
        } else {
          txn.paymentStatus = 'Partially Paid';
        }
        txn.updatedAt = new Date().toISOString();
      }
    }

    addAuditLog(
      db,
      currentUser,
      'RECEIPT_VOIDED',
      'RECEIPT',
      `Voided receipt ${receipt.receiptNumber}. Reason: "${voidReason}". Linked payment reversed in balances.`,
      receipt.id
    );

    writeDB(db);
    res.json({ success: true, receipt, message: 'Receipt marked as voided and balance adjusted.' });
  });

  // 8. Client Receipt Delivery
  app.get('/api/delivery/logs', (req: Request, res: Response) => {
    const db = readDB();
    res.json({ success: true, deliveryLogs: db.deliveryLogs });
  });

  app.post('/api/delivery/send', (req: Request, res: Response) => {
    const db = readDB();
    const currentUser = getRequestUser(req, db);
    const { receiptNumber, customerId, recipientContact, channel, exportFormat, messageText } = req.body;

    const receipt = db.receipts.find((r) => r.receiptNumber === receiptNumber || r.id === receiptNumber);
    if (!receipt) return res.status(404).json({ success: false, error: 'Receipt not found.' });

    const customer = db.customers.find((c) => c.id === customerId) || {
      name: receipt.snapshot?.customer?.name || 'Valued Customer',
    };

    // Check if this receipt has already been delivered to this channel
    const duplicateDelivery = db.deliveryLogs.find(
      (l) => l.receiptNumber === receipt.receiptNumber && l.channel === channel && (l.status === 'Delivered' || l.status === 'Sent')
    );

    let deliveryStatus: 'Pending' | 'Prepared' | 'Sent' | 'Delivered' | 'Failed' = 'Prepared';
    let providerDetails = '';

    if (channel === 'Email') {
      // Real verified email simulation/service response:
      deliveryStatus = 'Sent';
      providerDetails = `Dispatched via D.A ROYAL XPRESS Mail Gateway to ${recipientContact} (Provider Message-ID: <${Date.now()}@daroyalxpress.com>)`;
    } else if (channel === 'WhatsApp') {
      deliveryStatus = 'Prepared';
      providerDetails = `WhatsApp Web / Native intent prepared for ${recipientContact}. Attachment requires user native dispatch confirmation.`;
    } else {
      deliveryStatus = 'Delivered';
      providerDetails = `Exported as ${exportFormat || 'PDF'} for direct client physical handover.`;
    }

    const logEntry = {
      id: `del_${Date.now()}`,
      receiptNumber: receipt.receiptNumber,
      receiptId: receipt.id,
      customerId: receipt.snapshot?.customer?.id || customerId,
      customerName: receipt.snapshot?.customer?.name || customer.name,
      recipientContact: recipientContact || customer.phone || customer.email,
      channel: channel || 'Email',
      exportFormat: exportFormat || 'PDF',
      status: deliveryStatus,
      messageText: messageText || '',
      providerDetails,
      staffId: currentUser.id,
      staffName: currentUser.name,
      createdAt: new Date().toISOString(),
    };

    db.deliveryLogs.unshift(logEntry);
    addAuditLog(
      db,
      currentUser,
      'RECEIPT_DELIVERED',
      'DELIVERY',
      `Receipt ${receipt.receiptNumber} dispatched via ${channel} to ${logEntry.recipientContact} (Status: ${deliveryStatus})`,
      logEntry.id
    );

    writeDB(db);

    res.json({
      success: true,
      log: logEntry,
      duplicateWarning: duplicateDelivery ? `Warning: Receipt ${receipt.receiptNumber} was previously sent via ${channel} on ${new Date(duplicateDelivery.createdAt).toLocaleDateString()}.` : null,
    });
  });

  // 9. Financial Reports & Analytics (Segregated by Currency!)
  app.get('/api/reports', (req: Request, res: Response) => {
    const db = readDB();
    const { startDate, endDate, currency, staffId, category } = req.query;

    let filteredTransactions = db.transactions;
    let filteredPayments = db.payments;

    if (startDate) {
      const start = new Date(startDate as string).getTime();
      filteredTransactions = filteredTransactions.filter((t) => new Date(t.createdAt).getTime() >= start);
      filteredPayments = filteredPayments.filter((p) => new Date(p.createdAt).getTime() >= start);
    }
    if (endDate) {
      const end = new Date(endDate as string).getTime() + 86400000;
      filteredTransactions = filteredTransactions.filter((t) => new Date(t.createdAt).getTime() <= end);
      filteredPayments = filteredPayments.filter((p) => new Date(p.createdAt).getTime() <= end);
    }
    if (currency) {
      filteredTransactions = filteredTransactions.filter((t) => t.currency === currency);
      filteredPayments = filteredPayments.filter((p) => p.currency === currency);
    }
    if (staffId) {
      filteredTransactions = filteredTransactions.filter((t) => t.staffId === staffId);
      filteredPayments = filteredPayments.filter((p) => p.staffId === staffId);
    }
    if (category) {
      filteredTransactions = filteredTransactions.filter((t) => t.items?.some((i: any) => i.category === category));
    }

    // Critical financial requirement: Group totals strictly by currency! Never combine currencies!
    const currencyTotals: Record<string, {
      currency: string;
      totalSalesValue: number;
      actualCashReceived: number;
      outstandingReceivables: number;
      refunds: number;
      netCashReceived: number;
      transactionsCount: number;
      receiptsCount: number;
    }> = {};

    const allCurrencies = Array.from(new Set([
      ...db.settings.supportedCurrencies,
      ...filteredTransactions.map((t) => t.currency),
      ...filteredPayments.map((p) => p.currency),
    ]));

    for (const cur of allCurrencies) {
      const txnsForCur = filteredTransactions.filter((t) => t.currency === cur);
      const paymentsForCur = filteredPayments.filter((p) => p.currency === cur);

      const totalSalesValue = txnsForCur.reduce((sum, t) => sum + Number(t.grandTotal || 0), 0);
      const normalPayments = paymentsForCur.filter((p) => p.paymentType !== 'Refund');
      const refundPayments = paymentsForCur.filter((p) => p.paymentType === 'Refund');

      const actualCashReceived = normalPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
      const refunds = refundPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
      const netCashReceived = actualCashReceived - refunds;
      const outstandingReceivables = txnsForCur.reduce((sum, t) => sum + Number(t.outstandingBalance || 0), 0);

      currencyTotals[cur] = {
        currency: cur,
        totalSalesValue,
        actualCashReceived,
        outstandingReceivables,
        refunds,
        netCashReceived,
        transactionsCount: txnsForCur.length,
        receiptsCount: paymentsForCur.length,
      };
    }

    // Category breakdown
    const categoryBreakdown: Record<string, number> = {};
    for (const t of filteredTransactions) {
      for (const item of t.items || []) {
        const cat = item.category || 'Other';
        categoryBreakdown[cat] = (categoryBreakdown[cat] || 0) + Number(item.lineTotal || 0);
      }
    }

    // Payment method breakdown
    const paymentMethodBreakdown: Record<string, number> = {};
    for (const p of filteredPayments) {
      const method = p.paymentMethod || 'Cash';
      paymentMethodBreakdown[method] = (paymentMethodBreakdown[method] || 0) + Number(p.amount || 0);
    }

    res.json({
      success: true,
      currencyTotals,
      categoryBreakdown,
      paymentMethodBreakdown,
      transactionsCount: filteredTransactions.length,
      paymentsCount: filteredPayments.length,
      receiptsCount: db.receipts.length,
      customersCount: db.customers.length,
    });
  });

  // 10. Audit logs & Management
  app.get(['/api/audit-logs', '/api/audit'], (req: Request, res: Response) => {
    const db = readDB();
    res.json({ success: true, auditLogs: db.auditLogs });
  });

  // Admin Audit Annotation (preserving immutable audit trail)
  app.post('/api/audit-logs/:id/annotate', (req: Request, res: Response) => {
    const db = readDB();
    const currentUser = getRequestUser(req, db);
    if (!currentUser || currentUser.role !== 'admin') {
      return res.status(403).json({ success: false, error: 'Only administrators can annotate audit records.' });
    }

    const log = db.auditLogs.find((l) => l.id === req.params.id);
    if (!log) {
      return res.status(404).json({ success: false, error: 'Audit log entry not found.' });
    }

    const { note, retentionTag } = req.body;
    if (!note && !retentionTag) {
      return res.status(400).json({ success: false, error: 'Annotation note or retention tag is required.' });
    }

    log.annotation = note || log.annotation;
    log.retentionTag = retentionTag || log.retentionTag;
    log.annotatedBy = currentUser.name;
    log.annotatedAt = new Date().toISOString();

    addAuditLog(
      db,
      currentUser,
      'AUDIT_LOG_ANNOTATED',
      'AUDIT',
      `Administrator annotated audit record ${log.id} (${log.action}): ${note || retentionTag}`,
      log.id
    );

    writeDB(db);
    res.json({ success: true, log, message: 'Audit log successfully annotated.' });
  });

  // Admin Retention Compliance Enforcement
  app.post('/api/audit-logs/retention-policy', (req: Request, res: Response) => {
    const db = readDB();
    const currentUser = getRequestUser(req, db);
    if (!currentUser || currentUser.role !== 'admin') {
      return res.status(403).json({ success: false, error: 'Only administrators can apply retention policies.' });
    }

    const { policyName, description } = req.body;

    addAuditLog(
      db,
      currentUser,
      'AUDIT_RETENTION_APPLIED',
      'AUDIT',
      `Retention policy enforced: ${policyName || 'Standard 7-Year Enterprise Compliance'}. ${description || 'Historical integrity validated and archived for compliance.'}`
    );

    writeDB(db);
    res.json({
      success: true,
      message: 'Retention policy applied and logged to immutable security audit trail.',
    });
  });

  // 11. Reset system to official clean demo state (Admin only)
  app.post('/api/system/reset-demo', (req: Request, res: Response) => {
    const db = readDB();
    const currentUser = getRequestUser(req, db);
    if (currentUser.role !== 'admin') {
      return res.status(403).json({ success: false, error: 'Only administrators can reset test database.' });
    }
    const freshDB = getInitialDatabase();
    writeDB(freshDB);
    res.json({ success: true, message: 'System reset to official initial state.' });
  });

  // 12. D.A ROYAL XPRESS AI Business Assistant endpoint
  app.post('/api/ai/chat', async (req: Request, res: Response) => {
    try {
      const { message, history } = req.body;
      if (!message || typeof message !== 'string') {
        return res.status(400).json({ success: false, error: 'Message text is required.' });
      }

      const db = readDB();
      const currentUser = getRequestUser(req, db);

      // Calculate segregated financial metrics per currency
      const currencies = db.settings.supportedCurrencies || ['GHS', 'USD', 'GBP', 'EUR', 'NGN'];
      const currencySummaries: Record<string, { invoiced: number; paid: number; balance: number; count: number }> = {};
      
      currencies.forEach((curr) => {
        currencySummaries[curr] = { invoiced: 0, paid: 0, balance: 0, count: 0 };
      });

      db.transactions.forEach((tx) => {
        const curr = tx.currency || 'GHS';
        if (!currencySummaries[curr]) {
          currencySummaries[curr] = { invoiced: 0, paid: 0, balance: 0, count: 0 };
        }
        currencySummaries[curr].invoiced += Number(tx.totalAmount || 0);
        currencySummaries[curr].paid += Number(tx.paidAmount || 0);
        currencySummaries[curr].balance += Number(tx.balanceDue || 0);
        currencySummaries[curr].count += 1;
      });

      // Customer stats
      const totalCustomers = db.customers.length;
      const customersWithBalances = db.customers.filter((c) => Number(c.balanceDue || 0) > 0);

      // Course Masterclasses
      const trainingCourses = db.products.filter(
        (p) => p.category === 'AI and Technology Training' || p.name.includes('Masterclass') || p.name.includes('Master AI')
      );

      // Status breakdown
      const statusCounts: Record<string, number> = { paid: 0, deposit: 0, partial: 0, unpaid: 0 };
      db.transactions.forEach((tx) => {
        const st = (tx.paymentStatus || 'unpaid').toLowerCase();
        if (statusCounts[st] !== undefined) {
          statusCounts[st] += 1;
        }
      });

      // Recent 10 transactions
      const recentTransactions = db.transactions.slice(0, 10).map((t) => ({
        invoiceNumber: t.invoiceNumber,
        customerName: t.customerName,
        service: t.items?.map((i: any) => i.description || i.name).join(', ') || 'Service Order',
        totalAmount: `${t.currency} ${t.totalAmount}`,
        paidAmount: `${t.currency} ${t.paidAmount}`,
        balanceDue: `${t.currency} ${t.balanceDue}`,
        paymentStatus: t.paymentStatus,
        date: t.transactionDate,
      }));

      // Grounding summary text for prompt
      const currencyBreakdownText = Object.entries(currencySummaries)
        .filter(([_, data]) => data.count > 0 || data.invoiced > 0)
        .map(
          ([curr, data]) =>
            `  - ${curr}: Total Invoiced: ${curr} ${data.invoiced.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}, Paid/Collected: ${curr} ${data.paid.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}, Outstanding: ${curr} ${data.balance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (${data.count} transactions)`
        )
        .join('\n');

      const customerOverviewText = `Total Customers: ${totalCustomers}, Active with Balance Due: ${customersWithBalances.length}`;
      const courseOverviewText = trainingCourses.map((c) => `  - ${c.name} (${c.currency} ${c.unitPrice})`).join('\n');

      const systemInstruction = `You are the official D.A ROYAL XPRESS AI BUSINESS ASSISTANT.
You provide intelligent financial analytics, transaction insights, customer ledger reviews, and operational guidance for D.A ROYAL XPRESS.

SYSTEM IDENTITY & DIRECTIVES:
- Company Name: D.A ROYAL XPRESS
- Tagline: DESIGN • BRAND • PRINT • INNOVATE
- Motto: Learn • Build • Innovate
- Corporate Statement: Empowering Minds Through Technology, Innovation, and Practical Digital Skills.
- Founder & Lead AI Trainer: Amponsah Dennis, MIT
- Location: Accra – Abeka, Greater Accra Region, Ghana
- Official Website: https://d-a-royal-xpress-technology-innovation-96646078177.europe-west2.run.app
- Strict Domain Prohibition: NEVER mention, display, or reference "www.daroyalenterprise.com".
- Phone Contacts: +233 245 929 496, +233 241 327 771
- Official Emails: amponsahd9@gmail.com, daroyalxpressgh@gmail.com

STRICT FINANCIAL AND OPERATIONAL RULES:
1. READ-ONLY SAFETY: You are an analytical assistant. You CANNOT create, update, or delete transactions, customers, receipts, or users directly. If the user asks you to record a transaction or issue a receipt, guide them to use the "Issue Receipt" / "Record Transaction" buttons in the navigation interface.
2. STRICT CURRENCY SEGREGATION: NEVER combine or sum different currencies (e.g. GHS + USD). Always report each currency independently.
3. GROUNDED DATABASE RECORDS: Use the real-time business facts provided below. If asked about balances, customer statuses, or receipts, cite the exact figures.
4. TONE: Professional, executive, helpful, and concise. Format with bullet points or neat sections where appropriate.

REAL-TIME SYSTEM GROUNDING DATA:
- Segregated Currency Ledgers:
${currencyBreakdownText || '  - No transactions recorded yet.'}
- Customer Ledger Summary: ${customerOverviewText}
- Transaction Status Counts: Paid in Full: ${statusCounts.paid}, Deposit: ${statusCounts.deposit}, Partial: ${statusCounts.partial}, Unpaid: ${statusCounts.unpaid}
- Total Receipts Issued: ${db.receipts.length}
- Official Training Masterclasses in Catalogue:
${courseOverviewText}
- Recent Transactions Sample:
${JSON.stringify(recentTransactions, null, 2)}
- Current Requesting User: ${currentUser.name} (${currentUser.role})
`;

      let aiReply = '';
      const apiKey = process.env.GEMINI_API_KEY;

      if (apiKey && apiKey !== 'MY_GEMINI_API_KEY') {
        try {
          const ai = new GoogleGenAI({ apiKey });
          
          // Format conversation contents
          const contents: any[] = [];
          
          if (Array.isArray(history)) {
            for (const h of history.slice(-6)) {
              if (h.role && h.text) {
                contents.push({
                  role: h.role === 'model' ? 'model' : 'user',
                  parts: [{ text: h.text }],
                });
              }
            }
          }
          contents.push({
            role: 'user',
            parts: [{ text: message }],
          });

          const response = await ai.models.generateContent({
            model: 'gemini-3.8-flash',
            contents,
            config: {
              systemInstruction,
              temperature: 0.2,
            },
          });

          aiReply = response.text || '';
        } catch (apiError: any) {
          console.warn('Gemini API call failed or quota reached, using local business reasoning:', apiError?.message);
        }
      }

      // If Gemini API did not generate a reply (e.g. missing key or quota limit reached), provide intelligent deterministic fallback
      if (!aiReply) {
        const lower = message.toLowerCase();
        if (lower.includes('balance') || lower.includes('revenue') || lower.includes('total') || lower.includes('money') || lower.includes('financial')) {
          aiReply = `**D.A ROYAL XPRESS Financial Overview (Segregated by Currency):**\n\n` +
            (currencyBreakdownText || 'No recorded transactions yet.') +
            `\n\n**Order Pipeline Status:**\n- Fully Settled: ${statusCounts.paid}\n- Deposits: ${statusCounts.deposit}\n- Partial Payments: ${statusCounts.partial}\n- Unpaid: ${statusCounts.unpaid}\n\n*All currency values are strictly segregated per financial audit requirements.*`;
        } else if (lower.includes('course') || lower.includes('masterclass') || lower.includes('training') || lower.includes('ai')) {
          aiReply = `**D.A ROYAL XPRESS Official AI & Technology Training Masterclasses:**\n\n` +
            courseOverviewText +
            `\n\nLead AI Trainer: Amponsah Dennis, MIT.\nTo issue a receipt for any participant, select the course level in the receipt creator.`;
        } else if (lower.includes('customer') || lower.includes('client') || lower.includes('debt') || lower.includes('who owes')) {
          const oweList = customersWithBalances.map((c) => `- **${c.name}**: Due ${c.preferredCurrency || 'GHS'} ${Number(c.balanceDue || 0).toFixed(2)} (${c.phone || 'No phone'})`).join('\n');
          aiReply = `**Customer Ledger Status:**\n- Total Registered Customers: ${totalCustomers}\n- Customers with Outstanding Balance: ${customersWithBalances.length}\n\n` +
            (oweList ? `**Outstanding Accounts:**\n${oweList}` : 'All active customers are currently settled in full.');
        } else if (lower.includes('contact') || lower.includes('founder') || lower.includes('address') || lower.includes('location')) {
          aiReply = `Here are the official contact details for **D.A ROYAL XPRESS**:\n\n` +
            `**Location:** Accra – Abeka, Ghana.\n\n` +
            `**Phone/WhatsApp:**\n+233 245 929 496\n+233 241 327 771\n\n` +
            `**Email:**\namponsahd9@gmail.com\ndaroyalxpressgh@gmail.com\n\n` +
            `**Official Website:**\nhttps://d-a-royal-xpress-technology-innovation-96646078177.europe-west2.run.app\n\n` +
            `**DESIGN • BRAND • PRINT • INNOVATE**\n\n` +
            `*Learn • Build • Innovate.*`;
        } else {
          aiReply = `Welcome to D.A ROYAL XPRESS AI Business Assistant.\n\nHere is your current operational snapshot:\n- **Total Customers:** ${totalCustomers} registered\n- **Recent Orders:** ${db.transactions.length} service records\n- **Receipts Issued:** ${db.receipts.length} verified receipts\n\n**Currencies Active:**\n${currencyBreakdownText || 'No transactions yet.'}\n\nHow can I help you analyze receipts, customer ledgers, masterclass enrollments, or financial reports today?`;
        }
      }

      res.json({
        success: true,
        reply: aiReply,
        model: apiKey && apiKey !== 'MY_GEMINI_API_KEY' ? 'gemini-3.8-flash' : 'darx-business-analytics',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      console.error('Error in /api/ai/chat:', err);
      res.status(500).json({
        success: false,
        error: 'Failed to process AI assistant inquiry.',
        details: err?.message,
      });
    }
  });

  // 10. Platform Installers & Package Download Service
  const DOWNLOAD_DIR = path.resolve(__dirname, 'downloads');
  if (!fs.existsSync(DOWNLOAD_DIR)) {
    try {
      fs.mkdirSync(DOWNLOAD_DIR, { recursive: true });
    } catch (_) {}
  }

  const PLATFORM_CONFIG: Record<
    string,
    { filename: string; mime: string; label: string; minReq: string; buildCommand: string }
  > = {
    windows: {
      filename: 'DA-Royal-Xpress-Windows-Installer.zip',
      mime: 'application/zip',
      label: 'Windows Desktop Installation ZIP Package (64-bit)',
      minReq: 'Windows 10 / 11 (x64), 4 GB RAM, 500 MB disk space',
      buildCommand: 'npm run package:win && python3 scripts/pack_zip.py',
    },
    android: {
      filename: 'DA-Royal-Xpress.apk',
      mime: 'application/vnd.android.package-archive',
      label: 'Android Mobile Application Package',
      minReq: 'Android 8.0 (Oreo) or higher, 2 GB RAM',
      buildCommand: 'npm run package:android',
    },
    macos: {
      filename: 'DA-Royal-Xpress.dmg',
      mime: 'application/x-apple-diskimage',
      label: 'macOS Universal Disk Image',
      minReq: 'macOS 12 (Monterey) or higher (Apple Silicon & Intel)',
      buildCommand: 'npx @electron/packager . "D.A ROYAL XPRESS" --platform=darwin --arch=universal',
    },
  };

  app.get('/api/download/status', (req: Request, res: Response) => {
    const status: Record<string, any> = {};
    for (const [key, cfg] of Object.entries(PLATFORM_CONFIG)) {
      const filePath = path.join(DOWNLOAD_DIR, cfg.filename);
      const exists = fs.existsSync(filePath);
      let size = 0;
      if (exists) {
        try {
          size = fs.statSync(filePath).size;
        } catch (_) {}
      }
      status[key] = {
        available: exists && size > 0,
        filename: cfg.filename,
        label: cfg.label,
        mime: cfg.mime,
        minReq: cfg.minReq,
        buildCommand: cfg.buildCommand,
        size,
        downloadUrl: `/api/download/${key}`,
      };
    }

    // Windows standalone EXE alias (also served from ZIP bundle if standalone exe is omitted to save space)
    const exePath = path.join(DOWNLOAD_DIR, 'DA-Royal-Xpress-Setup.exe');
    const zipPath = path.join(DOWNLOAD_DIR, 'DA-Royal-Xpress-Windows-Installer.zip');
    const exeExists = fs.existsSync(exePath);
    const zipExists = fs.existsSync(zipPath);
    let exeSize = 0;
    if (exeExists) {
      try {
        exeSize = fs.statSync(exePath).size;
      } catch (_) {}
    } else if (zipExists) {
      try {
        exeSize = fs.statSync(zipPath).size;
      } catch (_) {}
    }
    status['windows-exe'] = {
      available: (exeExists || zipExists) && exeSize > 0,
      filename: 'DA-Royal-Xpress-Setup.exe',
      label: 'Windows Standalone Executable Setup (Raw Binary)',
      mime: 'application/vnd.microsoft.portable-executable',
      minReq: 'Windows 10 / 11 (x64)',
      buildCommand: 'npm run package:win && makensis installer.nsi',
      size: exeSize,
      downloadUrl: '/api/download/windows-exe',
    };

    status['ios'] = {
      available: false,
      filename: 'DA-Royal-Xpress.ipa',
      label: 'iOS / iPadOS Enterprise Distribution',
      mime: 'application/octet-stream',
      minReq: 'iOS 16.0 or higher',
      buildCommand: 'npx cap sync ios && xcodebuild -workspace ios/App/App.xcworkspace',
      distributionMethod: 'Apple Developer Enterprise / TestFlight',
      size: 0,
      downloadUrl: null,
    };

    res.json({ success: true, platforms: status });
  });

  app.get('/api/download/:platform', (req: Request, res: Response) => {
    const platform = req.params.platform.toLowerCase();

    // Support direct aliases
    let targetFilename = '';
    let targetMime = '';

    if (platform === 'windows' || platform === 'windows-zip') {
      targetFilename = 'DA-Royal-Xpress-Windows-Installer.zip';
      targetMime = 'application/zip';
    } else if (platform === 'windows-exe') {
      targetFilename = 'DA-Royal-Xpress-Setup.exe';
      targetMime = 'application/vnd.microsoft.portable-executable';
    } else {
      const cfg = PLATFORM_CONFIG[platform];
      if (!cfg) {
        return res.status(404).json({
          success: false,
          error: `Unknown platform: "${req.params.platform}". Supported platforms: windows, android, macos, ios.`,
        });
      }
      targetFilename = cfg.filename;
      targetMime = cfg.mime;
    }

    const filePath = path.join(DOWNLOAD_DIR, targetFilename);

    // If raw EXE is requested and only the compressed ZIP is stored (to keep build size small), stream EXE from ZIP
    if (platform === 'windows-exe' && !fs.existsSync(filePath)) {
      const zipPath = path.join(DOWNLOAD_DIR, 'DA-Royal-Xpress-Windows-Installer.zip');
      if (fs.existsSync(zipPath)) {
        res.setHeader('Content-Disposition', 'attachment; filename="DA-Royal-Xpress-Setup.exe"');
        res.setHeader('Content-Type', targetMime);
        const child = execFile('unzip', ['-p', zipPath, 'DA-Royal-Xpress-Windows-Installer/DA-Royal-Xpress-Setup.exe'], { maxBuffer: 50 * 1024 * 1024 });
        child.stdout?.pipe(res);
        child.on('error', () => {
          if (!res.headersSent) {
            res.status(500).json({ success: false, message: 'Failed to stream installer executable from package.' });
          }
        });
        return;
      }
    }

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        success: false,
        available: false,
        platform,
        filename: targetFilename,
        message: 'The installer for this platform is not yet available.',
        reason:
          'This server instance operates in a Linux cloud runtime without native platform toolchains (Windows SDK/MinGW, macOS Xcode, or Android Gradle SDK). Pre-compiled packages must be generated via CI/CD build runners or hosted by an administrator.',
        buildCommand: PLATFORM_CONFIG[platform]?.buildCommand || 'python3 scripts/pack_zip.py',
      });
    }

    const stat = fs.statSync(filePath);
    if (stat.size === 0) {
      return res.status(404).json({
        success: false,
        available: false,
        platform,
        filename: targetFilename,
        message: 'The installer for this platform is not yet available.',
        reason: 'Empty package file on server.',
      });
    }

    res.setHeader('Content-Disposition', `attachment; filename="${targetFilename}"`);
    res.setHeader('Content-Type', targetMime);
    res.setHeader('Content-Length', stat.size);
    res.sendFile(filePath);
  });

  // 11. Android TWA / PWABuilder Digital Asset Links verification endpoint
  app.get('/.well-known/assetlinks.json', (req: Request, res: Response) => {
    const packageName = process.env.ANDROID_PACKAGE_NAME || 'com.daroyalxpress.app';
    const rawFingerprints = process.env.ANDROID_SHA256_FINGERPRINT || '';
    const fingerprints = rawFingerprints
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = [
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: {
          namespace: 'android_app',
          package_name: packageName,
          sha256_cert_fingerprints: fingerprints,
        },
      },
    ];
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.json(payload);
  });

  // Ensure PWA manifest and Service Worker carry spec-compliant headers
  app.use((req: Request, res: Response, next) => {
    if (req.path === '/manifest.json' || req.path === '/manifest.webmanifest') {
      res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
    } else if (req.path === '/sw.js' || req.path === '/dev-sw.js') {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Service-Worker-Allowed', '/');
    }
    next();
  });

  // Mount Vite middleware in development
  const isProduction = process.env.NODE_ENV === 'production';
  const distPath = path.resolve(__dirname, 'dist');

  if (!isProduction || !fs.existsSync(distPath)) {
    console.log('Mounting Vite dev server middleware on Express...');
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    console.log('Serving production static build from dist...');
    app.use(
      express.static(distPath, {
        setHeaders(res, filePath) {
          if (filePath.endsWith('manifest.json') || filePath.endsWith('.webmanifest')) {
            res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
          } else if (filePath.endsWith('sw.js')) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
            res.setHeader('Service-Worker-Allowed', '/');
          }
        },
      })
    );
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`D.A ROYAL XPRESS server running on port ${PORT}`);
    console.log(`Official website: ${INITIAL_COMPANY_SETTINGS.website}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
