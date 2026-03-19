import { v } from 'convex/values';
import { authTables } from '@convex-dev/auth/server';
import { defineSchema, defineTable } from 'convex/server';

export default defineSchema({
  ...authTables,

  users: defineTable({
    email: v.optional(v.string()),
    phone: v.optional(v.string()),
    name: v.optional(v.string()),
    bio: v.optional(v.string()),
    gender: v.optional(v.string()),
    birthday: v.optional(v.number()),
    image: v.optional(v.union(v.string(), v.null())),
    emailVerificationTime: v.optional(v.float64()),
    phoneVerificationTime: v.optional(v.float64()),
    isAnonymous: v.optional(v.boolean()),
    githubId: v.optional(v.number()),
  })
    .index('email', ['email'])
    .index('phone', ['phone']),

  // Metadata de synchronisation
  sync_metadata: defineTable({
    userId: v.id('users'),
    lastSyncedAt: v.number(), // Timestamp Unix
  }).index('by_user', ['userId']),

  // --- TABLES MÉTIER ---

  breeds: defineTable({
    name: v.string(),
    type: v.string(), // e.g. 'Poulet'
    characteristics: v.optional(v.string()),
    userId: v.optional(v.id('users')), // Optionnel si on veut du partagé global
  }).index('by_user', ['userId']),

  settings: defineTable({
    userId: v.id('users'),
    currency: v.string(), // e.g. 'F'
  }).index('by_user', ['userId']),

  batches: defineTable({
    userId: v.id('users'),
    breedId: v.optional(v.id('breeds')),
    title: v.string(),
    startDate: v.string(), // ISO date
    initialQuantity: v.number(),
    currentQuantity: v.number(),
    initialAge: v.number(),
    status: v.string(), // 'active', etc.
    lastUpdated: v.number(),
  }).index('by_user', ['userId']),

  egg_production: defineTable({
    batchId: v.id('batches'),
    date: v.string(),
    quantity: v.number(),
    rejectedQuantity: v.number(),
    feedConsumption: v.number(),
    observations: v.optional(v.string()),
  }).index('by_batch', ['batchId']),

  mortality: defineTable({
    batchId: v.id('batches'),
    date: v.string(),
    quantity: v.number(),
    cause: v.optional(v.string()),
    reason: v.optional(v.string()),
    observations: v.optional(v.string()),
  }).index('by_batch', ['batchId']),

  sales: defineTable({
    batchId: v.id('batches'),
    date: v.string(),
    quantity: v.number(),
    price: v.number(),
    customer: v.optional(v.string()),
  }).index('by_batch', ['batchId']),

  incubations: defineTable({
    userId: v.id('users'),
    batchId: v.optional(v.id('batches')),
    startDate: v.string(),
    durationDays: v.number(),
    eggQuantity: v.number(),
    incubatorId: v.optional(v.string()),
    status: v.string(),
  }).index('by_user', ['userId']),

  incubation_adjustments: defineTable({
    incubationId: v.id('incubations'),
    date: v.string(),
    temperature: v.optional(v.number()),
    humidity: v.optional(v.number()),
    rotationCount: v.optional(v.number()),
    ventilationStatus: v.optional(v.string()),
    notes: v.optional(v.string()),
  }).index('by_incubation', ['incubationId']),

  notifications: defineTable({
    userId: v.id('users'),
    title: v.string(),
    message: v.string(),
    isRead: v.boolean(),
    scheduledAt: v.optional(v.number()),
    frequency: v.string(), // 'once', 'daily', etc.
    status: v.string(),
  }).index('by_user', ['userId']),

  expenses: defineTable({
    userId: v.id('users'),
    batchId: v.optional(v.id('batches')),
    category: v.string(),
    title: v.string(),
    amount: v.number(),
    date: v.string(),
    observations: v.optional(v.string()),
  }).index('by_user', ['userId']),

  ai_scans: defineTable({
    batchId: v.id('batches'),
    diseaseLabel: v.string(),
    confidence: v.number(),
    imageUri: v.optional(v.string()),
  }).index('by_batch', ['batchId']),

  // Bibliothèques partagées ou personnalisées
  medications: defineTable({
    slug: v.string(), // Unique par user si possible
    name: v.string(),
    subtitle: v.optional(v.string()),
    category: v.optional(v.string()),
    type: v.optional(v.string()),
    icon: v.optional(v.string()),
    stock: v.number(),
    dosage: v.optional(v.string()),
    duration: v.optional(v.string()),
    mode: v.optional(v.string()),
    instructions: v.optional(v.string()),
    targetDisease: v.optional(v.string()),
    ageRecommendation: v.optional(v.string()),
    advice: v.optional(v.string()),
    imageUrl: v.optional(v.string()),
    userId: v.optional(v.id('users')),
  })
    .index('by_slug', ['slug'])
    .index('by_user', ['userId']),

  feed_formulas: defineTable({
    slug: v.string(),
    name: v.string(),
    stage: v.string(),
    description: v.optional(v.string()),
    proteinPct: v.optional(v.number()),
    calciumPct: v.optional(v.number()),
    energyKcal: v.optional(v.number()),
    ingredients: v.optional(v.string()), // JSON string
    active: v.boolean(),
    userId: v.optional(v.id('users')),
  })
    .index('by_slug', ['slug'])
    .index('by_user', ['userId']),

  diseases: defineTable({
    slug: v.string(),
    name: v.string(),
    scientificName: v.optional(v.string()),
    category: v.optional(v.string()),
    risk: v.optional(v.string()),
    riskColor: v.optional(v.string()),
    curable: v.boolean(),
    contagion: v.optional(v.string()),
    incubation: v.optional(v.string()),
    cureRate: v.optional(v.string()),
    characteristics: v.optional(v.string()),
    imageUrl: v.optional(v.string()),
    tags: v.optional(v.string()),
  }).index('by_slug', ['slug']),

  disease_symptoms: defineTable({
    diseaseSlug: v.string(),
    title: v.string(),
    description: v.optional(v.string()),
  }).index('by_disease', ['diseaseSlug']),

  disease_treatments: defineTable({
    diseaseSlug: v.string(),
    treatmentType: v.string(),
    title: v.string(),
    description: v.optional(v.string()),
    dosage: v.optional(v.string()),
    medicationSlug: v.optional(v.string()),
    stock: v.number(),
  }).index('by_disease', ['diseaseSlug']),

  prophylaxis_schedule: defineTable({
    dayLabel: v.string(),
    sortOrder: v.number(),
    operation: v.string(),
    product: v.string(),
    mode: v.optional(v.string()),
    type: v.optional(v.string()),
    isVaccine: v.boolean(),
    medicationSlug: v.optional(v.string()),
  }),

  disease_advice: defineTable({
    diseaseSlug: v.string(),
    advice: v.string(),
    sortOrder: v.number(),
  }).index('by_disease', ['diseaseSlug']),
});
