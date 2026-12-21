export type Language = 'en' | 'rw';

export type PageRoute =
  | 'home'
  | 'courses'
  | 'course-detail'
  | 'events'
  | 'programmes'
  | 'programme-detail'
  | 'projects'
  | 'guides'
  | 'guide-detail'
  | 'topics'
  | 'topic-detail'
  | 'about'
  | 'contact'
  | 'verify'
  | 'editorial-policy'
  | 'ai-ethics'
  | 'privacy'
  | 'terms'
  | 'sitemap'
  | 'not-found'
  | 'dashboard'
  | 'admin';

export type StaffRole =
  | 'superadmin'
  | 'admin'
  | 'course_manager'
  | 'instructor'
  | 'reviewer'
  | 'support_staff'
  | 'learner';

export type PermissionKey =
  | 'view_founder_overview'
  | 'manage_courses'
  | 'manage_lessons'
  | 'publish_courses'
  | 'manage_learners'
  | 'manage_access'
  | 'review_projects'
  | 'manage_payments'
  | 'process_refunds'
  | 'manage_certificates'
  | 'manage_communication'
  | 'manage_support'
  | 'manage_staff_roles'
  | 'view_audit_logs'
  | 'manage_platform_settings'
  | 'export_data';

export interface BilingualText {
  en: string;
  rw: string;
}

export interface LearningLevel {
  level: number;
  codeRange?: string;
  title: BilingualText;
  summary: BilingualText;
  topics: { en: string[]; rw: string[] };
  evidence?: { en: string[]; rw: string[] };
  outcome: BilingualText;
}

export interface LessonKnowledgeCheck {
  question: BilingualText;
  options: { en: string[]; rw: string[] };
  correctIndex: number;
  explanation: BilingualText;
}

export interface LessonContent {
  dayNumber: number;
  weekNumber: number;
  weekTitle: BilingualText;
  isSample: boolean;
  durationMinutes: number;
  levelTag: string;
  title: BilingualText;
  deliverable?: BilingualText;
  downloadableResourceTitle?: BilingualText;
  lowBandwidthTip?: BilingualText;
  objectives: { en: string[]; rw: string[] };
  introduction: BilingualText;
  simpleExplanation: BilingualText;
  technicalExplanation: BilingualText;
  realWorldExample: BilingualText;
  rwandaExample: BilingualText;
  practicalDemo: BilingualText;
  tools: string[];
  exerciseSteps: { en: string[]; rw: string[] };
  reusableTemplate: BilingualText;
  commonMistakes: { en: string[]; rw: string[] };
  limitationsAndRisks: BilingualText;
  knowledgeCheck: LessonKnowledgeCheck;
  reflectionQuestion: BilingualText;
  furtherResources: string[];
}

export type LessonBlockType =
  | 'rich_text'
  | 'image'
  | 'video'
  | 'audio'
  | 'code'
  | 'callout'
  | 'table'
  | 'download'
  | 'external_resource'
  | 'quiz'
  | 'assignment'
  | 'reflection'
  | 'checklist'
  | 'interactive';

export type CloudStorageProvider = 'server_stream' | 'firebase_storage' | 's3_compatible';

export type VideoAccessLevel = 'enrolled_only' | 'sample_public' | 'staff_only';

export interface CourseMediaAsset {
  id: string;
  courseId: string;
  title: string;
  description?: string;
  mediaType: 'video' | 'audio' | 'document' | 'image';
  storageProvider: CloudStorageProvider;
  streamUrl: string;
  fileId?: string;
  storagePath?: string;
  mimeType: string;
  sizeBytes: number;
  durationSeconds?: number;
  resolutionLabel?: string;
  posterUrl?: string;
  captionsUrl?: string;
  accessLevel: VideoAccessLevel;
  uploadedByUid: string;
  uploadedByEmail: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LessonBlock {
  id: string;
  type: LessonBlockType;
  title?: string;
  body?: string;
  url?: string;
  caption?: string;
  altText?: string;
  language?: string;
  code?: string;
  variant?: 'tip' | 'warning' | 'rwanda_context' | 'note';
  headers?: string[];
  rows?: string[][];
  label?: string;
  question?: string;
  options?: string[];
  correctIndex?: number;
  explanation?: string;
  items?: string[];
  promptTemplate?: string;
  assetId?: string;
  storageProvider?: CloudStorageProvider;
  accessLevel?: VideoAccessLevel;
  posterUrl?: string;
  captionsUrl?: string;
  durationSeconds?: number;
  resolutionLabel?: string;
  fileSizeBytes?: number;
}

export interface CourseModule {
  id: string;
  courseId: string;
  orderIndex: number;
  titleEn: string;
  titleRw: string;
  summaryEn?: string;
  summaryRw?: string;
  releaseAt?: string;
  releaseAtMs?: number;
  isPublished: boolean;
  updatedAt?: unknown;
}

export interface StructuredLessonRecord {
  id: string;
  courseId: string;
  moduleId?: string;
  orderIndex?: number;
  dayNumber: number;
  weekNumber: number;
  isSample: boolean;
  isRequired?: boolean;
  estimatedMinutes?: number;
  enStatus?: 'draft' | 'published';
  rwStatus?: 'draft' | 'translation_needed' | 'published';
  releaseAt?: string;
  releaseAtMs?: number;
  titleEn: string;
  titleRw: string;
  summaryEn?: string;
  summaryRw?: string;
  objectivesEn?: string[];
  objectivesRw?: string[];
  blocksEnJson?: string;
  blocksRwJson?: string;
  deliverableEn?: string;
  deliverableRw?: string;
  levelTag?: string;
  tools?: string[];
  updatedAt?: unknown;
}

export interface LessonVersion {
  id: string;
  lessonId: string;
  courseId: string;
  savedBy: string;
  note?: string;
  snapshotJson: string;
  createdAt?: unknown;
}

export interface LearningPath {
  id: string;
  titleEn: string;
  titleRw: string;
  descriptionEn?: string;
  descriptionRw?: string;
  courseIds: string[];
  isPublished: boolean;
  updatedAt?: unknown;
}

export interface CourseGradingPolicy {
  mode: 'weighted' | 'quizzes_only' | 'project_only' | 'completion_only';
  quizWeightPct: number;
  projectWeightPct: number;
  completionWeightPct: number;
  minQuizAvg: number;
  minProjectScore: number;
  minCombinedScore: number;
  requireAllLessons: boolean;
}

export interface CourseProjectDef {
  id: string;
  key:
    | 'study_assistant'
    | 'auto_registration'
    | 'customer_inquiry'
    | 'content_planning'
    | 'research_assistant'
    | 'independent_final'
    | 'custom';
  number: string;
  titleEn: string;
  titleRw: string;
  summaryEn: string;
  summaryRw: string;
  deliverableEn: string;
  deliverableRw: string;
  tools: string[];
  workflowStepsEn: string[];
  workflowStepsRw: string[];
  isRequired?: boolean;
}

export interface RubricCriterionWeight {
  id: string;
  labelEn: string;
  labelRw: string;
  descriptionEn?: string;
  descriptionRw?: string;
  weightPct: number;
}

export interface Course {
  id: string;
  slug: string;
  code: string;
  status: 'draft' | 'in_review' | 'active' | 'upcoming' | 'scheduled' | 'archived';
  category: 'foundations' | 'prompting' | 'automation' | 'agents' | 'industry';
  visibility?: 'public' | 'unlisted' | 'private';
  isFree?: boolean;
  priceRwf: number;
  durationDays: number;
  capacity?: number;
  enrolledCount?: number;
  certificateEligible?: boolean;
  levelRange: string;
  ownerUid?: string;
  startDate?: string;
  endDate?: string;
  coverImageUrl?: string;
  promoVideoUrl?: string;
  promoVideoAssetId?: string;
  prerequisitesText?: string;
  prerequisitesRw?: string;
  gradingConfigJson?: string;
  practicalProjectsJson?: string;
  allowCustomProject?: boolean;
  seoTitle?: string;
  seoDescription?: string;
  ogTitle?: string;
  ogDescription?: string;
  ogImageUrl?: string;
  seoKeywords?: string;
  noIndex?: boolean;
  title: BilingualText;
  subtitle: BilingualText;
  description: BilingualText;
  outcomes: { en: string[]; rw: string[] };
  audience: { en: string[]; rw: string[] };
  deviceNote: BilingualText;
  updatedAt?: unknown;
}

export type SeoPageKey =
  | 'home'
  | 'courses'
  | 'events'
  | 'projects'
  | 'guides'
  | 'topics'
  | 'about'
  | 'contact'
  | 'verify';

export interface SeoPageConfig {
  id: SeoPageKey;
  pageKey: SeoPageKey;
  path: string;
  metaTitleEn: string;
  metaTitleRw: string;
  metaDescriptionEn: string;
  metaDescriptionRw: string;
  ogTitle?: string;
  ogDescription?: string;
  ogImageUrl?: string;
  keywords?: string;
  noIndex?: boolean;
  updatedBy: string;
  updatedAt?: unknown;
}

export type SeoArticleCategory =
  | 'education'
  | 'small_business'
  | 'employment'
  | 'ngos'
  | 'agriculture'
  | 'general_ai';

export type SeoArticleStatus = 'draft' | 'published' | 'unpublished';

export interface SeoArticle {
  id: string;
  slug: string;
  language: Language;
  pairedSlug?: string;
  category: SeoArticleCategory;
  title: string;
  excerpt: string;
  contentMarkdown: string;
  practicalSteps?: string[];
  rwandaContext?: string;
  metaTitle: string;
  metaDescription: string;
  ogTitle?: string;
  ogDescription?: string;
  featuredImageUrl?: string;
  featuredImageAlt: string;
  keywords?: string;
  canonicalUrl?: string;
  authorName: string;
  authorRole?: string;
  relatedCourseIds?: string[];
  relatedGuideSlugs?: string[];
  status: SeoArticleStatus;
  noIndex?: boolean;
  readingMinutes?: number;
  publishedAt?: unknown;
  updatedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SeoRedirect {
  id: string;
  fromPath: string;
  toPath: string;
  statusCode: 301 | 302;
  isActive: boolean;
  note?: string;
  updatedBy: string;
  updatedAt?: unknown;
}

export interface WeeklyAssessment {
  weekNumber: number;
  title: BilingualText;
  weightLabel: string;
  questions: LessonKnowledgeCheck[];
}

export interface PracticalProject {
  key:
    | 'study_assistant'
    | 'auto_registration'
    | 'customer_inquiry'
    | 'content_planning'
    | 'research_assistant'
    | 'independent_final';
  number: string;
  title: BilingualText;
  summary: BilingualText;
  workflowSteps: { en: string[]; rw: string[] };
  tools: string[];
  deliverable: BilingualText;
}

export interface AssessmentWeightItem {
  id: string;
  label: BilingualText;
  weightPct: number;
  requirement: BilingualText;
}

export interface RubricCriterion {
  id: string;
  criterion: BilingualText;
  weightPct: number;
  description: BilingualText;
}

export interface IndustryPathPreset {
  id: string;
  sectorCode: string;
  titleEn: string;
  titleRw: string;
  descriptionEn: string;
  descriptionRw: string;
  recommendedDays: number[];
  courseIds: string[];
}

export interface BlueprintInventorySection {
  id: string;
  title: BilingualText;
  items: { id: string; label: BilingualText }[];
}

export interface LearningTool {
  name: string;
  category: BilingualText;
  purpose: BilingualText;
  freeTierNote: BilingualText;
  url: string;
}

export interface TemplateResource {
  id: string;
  category: 'prompting' | 'automation' | 'ai_automation' | 'project';
  title: BilingualText;
  description: BilingualText;
  filename: string;
  contentEn: string;
  contentRw: string;
}

export interface EventPhotoItem {
  url: string;
  captionEn?: string;
  captionRw?: string;
}

export interface EventSpeakerItem {
  name: string;
  role: string;
  talkTitle?: string;
  photoUrl?: string;
}

export interface EventAgendaItem {
  time: string;
  title: string;
  speaker?: string;
}

export interface WorkshopEvent {
  id: string;
  title: BilingualText;
  description: BilingualText;
  dateLabel: string;
  timeLabel: string;
  format: 'online' | 'kigali_in_person' | 'hybrid';
  location: BilingualText;
  languageLabel: string;
  status: 'upcoming' | 'past';
  featured?: boolean;
  speaker: string;
  coverImageUrl?: string;
  attendeeCountLabel?: string;
  recordingUrl?: string;
  slidesUrl?: string;
  slidesLabel?: string;
  recapSummary?: BilingualText;
  highlightsEn?: string[];
  highlightsRw?: string[];
  galleryPhotos?: EventPhotoItem[];
  speakers?: EventSpeakerItem[];
  agenda?: EventAgendaItem[];
  agendaSidePhotoUrl?: string;
  promoVideoUrl?: string;
  promoVideoTitle?: string;
  promoVideoCaption?: string;
  promoTranscript?: string;
  relatedCourseId?: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  phoneNumber?: string;
  notifyEmail?: boolean;
  notifySms?: boolean;
  preferredLanguage: Language;
  role: StaffRole;
  accountStatus: 'active' | 'suspended';
  suspensionReason?: string;
  privacyConsentAcceptedAt?: string;
  marketingOptIn?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StaffRoleRecord {
  uid: string;
  email: string;
  displayName: string;
  role: Exclude<StaffRole, 'learner'>;
  permissions: PermissionKey[];
  assignedCourseIds: string[];
  status: 'active' | 'suspended';
  updatedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Cohort {
  id: string;
  courseId: string;
  name: string;
  code: string;
  instructorUid?: string;
  instructorName?: string;
  startDate: string;
  endDate: string;
  capacity: number;
  enrolledCount?: number;
  status: 'planned' | 'enrolling' | 'active' | 'completed' | 'archived';
  updatedAt?: unknown;
}

export interface CouponRecord {
  id: string;
  code: string;
  discountType: 'percent' | 'fixed_rwf';
  discountValue: number;
  courseId: string;
  maxUses: number;
  usedCount: number;
  expiresAt?: string;
  isActive: boolean;
  updatedAt?: unknown;
}

export interface ProgrammeRecord {
  id: string;
  slug: string;
  type: 'workshop' | 'webinar' | 'bootcamp' | 'cohort' | 'upcoming_course' | 'special_programme';
  titleEn: string;
  titleRw: string;
  descriptionEn: string;
  descriptionRw: string;
  dateLabel: string;
  timeLabel: string;
  timezone: string;
  format: 'online' | 'kigali_in_person' | 'hybrid';
  locationEn: string;
  locationRw: string;
  languageLabel: string;
  meetingUrl?: string;
  capacity: number;
  registeredCount?: number;
  eligibilityEn?: string;
  eligibilityRw?: string;
  priceRwf: number;
  status: 'draft' | 'upcoming' | 'registration_open' | 'fully_booked' | 'in_progress' | 'completed' | 'cancelled';
  featured: boolean;
  speaker: string;
  coverImageUrl?: string;
  attendeeCountLabel?: string;
  recordingUrl?: string;
  slidesUrl?: string;
  slidesLabel?: string;
  recapSummaryEn?: string;
  recapSummaryRw?: string;
  highlightsEn?: string[];
  highlightsRw?: string[];
  galleryPhotosJson?: string;
  speakersJson?: string;
  agendaJson?: string;
  agendaSidePhotoUrl?: string;
  promoVideoUrl?: string;
  promoVideoTitle?: string;
  promoVideoCaption?: string;
  promoTranscript?: string;
  relatedCourseId?: string;
  updatedAt?: unknown;
}

export interface QuizQuestionItem {
  id: string;
  type: 'multiple_choice' | 'true_false' | 'short_answer' | 'coding';
  questionEn: string;
  questionRw: string;
  optionsEn: string[];
  optionsRw: string[];
  correctIndex: number;
  correctText?: string;
  testLanguage?: 'javascript' | 'python' | 'sql' | 'html' | 'prompt';
  starterCode?: string;
  expectedOutput?: string;
  requiredPatterns?: string[];
  codingHintEn?: string;
  codingHintRw?: string;
  marks: number;
  explanationEn: string;
  explanationRw: string;
}

export interface DynamicQuiz {
  id: string;
  courseId: string;
  moduleId?: string;
  weekNumber: number;
  dayNumber?: number;
  titleEn: string;
  titleRw: string;
  descriptionEn?: string;
  descriptionRw?: string;
  passThreshold: number;
  timeLimitMinutes: number;
  maxAttempts: number;
  randomizeQuestions: boolean;
  isPublished: boolean;
  questionsJson: string;
  updatedAt?: unknown;
}

export interface RubricConfig {
  id: string;
  courseId: string;
  problemWeight: number;
  approachWeight: number;
  implementationWeight: number;
  testingWeight: number;
  docsWeight: number;
  passThreshold: number;
  criteriaJson?: string;
  updatedBy: string;
  updatedAt?: unknown;
}

export interface LearnerNote {
  id: string;
  userId: string;
  courseId: string;
  dayNumber: number;
  bookmarked: boolean;
  noteText: string;
  updatedAt?: unknown;
}

export interface TicketMessage {
  id: string;
  ticketId: string;
  ticketOwnerUid: string;
  senderUid: string;
  senderName: string;
  senderRole: 'learner' | 'staff';
  message: string;
  createdAt?: unknown;
}

export interface EmailTemplateRecord {
  id: string;
  templateKey: string;
  name: string;
  subjectEn: string;
  subjectRw: string;
  bodyEn: string;
  bodyRw: string;
  updatedBy: string;
  updatedAt?: unknown;
}

export interface ResourceItem {
  id: string;
  courseId: string;
  category: 'prompting' | 'automation' | 'ai_automation' | 'project';
  titleEn: string;
  titleRw: string;
  descriptionEn: string;
  descriptionRw: string;
  filename: string;
  externalUrl?: string;
  contentEn: string;
  contentRw: string;
  isPublished: boolean;
  updatedAt?: unknown;
}

export interface Enrollment {
  id: string;
  userId: string;
  courseId: string;
  userEmail: string;
  userName: string;
  status: 'pending' | 'active' | 'revoked' | 'expired';
  accessType?: 'paid' | 'free' | 'manual_grant' | 'complimentary' | 'sponsored';
  paymentRef: string;
  amountRwf: number;
  couponCode?: string;
  referralCode?: string;
  discountRwf?: number;
  cohortId?: string;
  cohortName?: string;
  completedDays: number[];
  completedLessonIds?: string[];
  currentDay: number;
  grantedBy?: string;
  grantReason?: string;
  expiresAt?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PaymentRecord {
  id: string;
  userId: string;
  courseId: string;
  provider: 'mtn_momo' | 'airtel_money' | 'manual';
  phoneMasked: string;
  amountRwf: number;
  couponCode?: string;
  referralCode?: string;
  discountRwf?: number;
  transactionRef: string;
  status: 'pending' | 'verified' | 'failed' | 'refunded';
  verifiedBy?: string;
  verificationNote?: string;
  createdAt?: unknown;
}

export interface RefundRecord {
  id: string;
  paymentId: string;
  userId: string;
  courseId: string;
  amountRwf: number;
  reason: string;
  status: 'processed' | 'pending';
  processedBy: string;
  createdAt?: unknown;
}

export interface QuizAttempt {
  id: string;
  userId: string;
  courseId: string;
  quizId?: string;
  quizTitle?: string;
  weekNumber: number;
  score: number;
  passed?: boolean;
  totalQuestions: number;
  correctCount: number;
  createdAt?: unknown;
}

export interface ProjectSubmission {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  courseId: string;
  projectKey:
    | 'study_assistant'
    | 'auto_registration'
    | 'customer_inquiry'
    | 'content_planning'
    | 'research_assistant'
    | 'independent_final'
    | 'custom';
  customProjectId?: string;
  customProjectTitle?: string;
  title: string;
  problemStatement: string;
  toolsUsed: string[];
  artifactUrl?: string;
  documentationSummary: string;
  status: 'submitted' | 'under_review' | 'approved' | 'needs_revision';
  score?: number;
  criterionScoresJson?: string;
  reviewerFeedback?: string;
  assignedReviewerUid?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Certificate {
  id: string;
  userId: string;
  learnerName: string;
  courseId: string;
  courseTitle: string;
  finalScore: number;
  status: 'valid' | 'revoked';
  issuedAt?: unknown;
  issuedBy: string;
}

export interface EventRegistration {
  id: string;
  userId: string;
  eventId: string;
  eventTitle: string;
  attendeeName: string;
  attendeeEmail: string;
  attendanceMode: 'online' | 'kigali_in_person';
  status: 'registered' | 'cancelled';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface InquiryRecord {
  id: string;
  type: 'contact' | 'waitlist';
  name: string;
  email: string;
  topic?: string;
  message?: string;
  courseSlug?: string;
  createdAt?: unknown;
}

export interface Announcement {
  id: string;
  titleEn: string;
  titleRw: string;
  bodyEn: string;
  bodyRw: string;
  audience: 'all' | 'learners' | 'staff';
  isPublished: boolean;
  createdBy: string;
  createdAt?: unknown;
}

export interface NotificationRecord {
  id: string;
  userId: string;
  title: string;
  message: string;
  category:
    | 'enrollment'
    | 'course'
    | 'payment'
    | 'assessment'
    | 'certificate'
    | 'referral'
    | 'cohort'
    | 'programme'
    | 'support'
    | 'system';
  isRead: boolean;
  createdAt?: unknown;
}

export interface SupportTicket {
  id: string;
  userId: string;
  userEmail: string;
  userName: string;
  category: 'access' | 'payment' | 'technical' | 'curriculum' | 'certificate' | 'other';
  priority: 'low' | 'normal' | 'high' | 'urgent';
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  subject: string;
  description: string;
  assignedToUid?: string;
  resolutionNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PlatformSettings {
  id: string;
  platformName: string;
  defaultLanguage: Language;
  allowSelfRegistration: boolean;
  maintenanceMode: boolean;
  momoIntegrationActive: boolean;
  airtelIntegrationActive: boolean;
  emailProviderActive: boolean;
  smsProviderActive: boolean;
  enablePublicVerify?: boolean;
  enableWaitlists?: boolean;
  enableSupportTickets?: boolean;
  enableCoupons?: boolean;
  enableReferrals?: boolean;
  referralDiscountPercent?: number;
  referralRewardRwf?: number;
  certificateOrgName?: string;
  certificateSignatoryName?: string;
  certificateSignatoryTitle?: string;
  certificateMinQuizAvg?: number;
  certificateMinProjectScore?: number;
  siteBaseUrl?: string;
  sitemapEnabled?: boolean;
  sitemapIncludeCourses?: boolean;
  sitemapIncludePaths?: boolean;
  sitemapIncludeProgrammes?: boolean;
  sitemapIncludeGuides?: boolean;
  sitemapIncludeBilingual?: boolean;
  robotsAllowIndexing?: boolean;
  robotsDisallowPaths?: string;
  robotsCustomRules?: string;
  googleSiteVerification?: string;
  gaMeasurementId?: string;
  updatedBy: string;
  updatedAt?: unknown;
}

export interface AuditLog {
  id: string;
  actorUid: string;
  actorEmail: string;
  actorRole?: string;
  action: string;
  targetCollection: string;
  targetId: string;
  previousState?: string;
  newState?: string;
  reason?: string;
  summary: string;
  createdAt?: unknown;
}

export interface IntegrationStatusResponse {
  momoActive: boolean;
  airtelActive: boolean;
  emailActive: boolean;
  smsActive: boolean;
  momoEnvironment?: 'sandbox' | 'production';
  airtelEnvironment?: 'sandbox' | 'production';
  cloudStorageProvider?: CloudStorageProvider;
  cloudStorageActive?: boolean;
}

export interface MaskedGatewayConfig {
  momo: {
    enabled: boolean;
    environment: 'sandbox' | 'production';
    apiUserMasked: string;
    apiKeyMasked: string;
    subscriptionKeyMasked: string;
    callbackSecretMasked: string;
    merchantMsisdn: string;
    targetCurrency: 'RWF' | 'EUR';
    configured: boolean;
    source: 'vault' | 'env' | 'none';
  };
  airtel: {
    enabled: boolean;
    environment: 'sandbox' | 'production';
    clientIdMasked: string;
    clientSecretMasked: string;
    callbackSecretMasked: string;
    configured: boolean;
    source: 'vault' | 'env' | 'none';
  };
  email: {
    enabled: boolean;
    provider: 'resend' | 'smtp';
    fromEmail: string;
    apiKeyMasked: string;
    smtpHost: string;
    smtpPort: number;
    smtpUserMasked: string;
    smtpPassMasked: string;
    configured: boolean;
    source: 'vault' | 'env' | 'none';
  };
  sms: {
    enabled: boolean;
    provider: 'africastalking' | 'twilio' | 'custom';
    senderId: string;
    username: string;
    apiKeyMasked: string;
    configured: boolean;
    source: 'vault' | 'env' | 'none';
  };
  cloudStorage: {
    enabled: boolean;
    provider: CloudStorageProvider;
    s3Endpoint: string;
    s3Region: string;
    s3Bucket: string;
    s3PublicBaseUrl: string;
    s3ForcePathStyle: boolean;
    signedUrlTtlSeconds: number;
    s3AccessKeyIdMasked: string;
    s3SecretAccessKeyMasked: string;
    configured: boolean;
    source: 'vault' | 'env' | 'none';
  };
  updatedAt?: string;
  updatedBy?: string;
}

export interface ServerPerformanceMetrics {
  timestamp: string;
  uptimeSeconds: number;
  concurrency: {
    inFlight: number;
    peakConcurrent: number;
    targetCapacityLabel: string;
  };
  traffic: {
    totalRequests: number;
    apiRequests: number;
    totalErrors5xx: number;
    rateLimited429: number;
    activeRateLimitBuckets: number;
  };
  latencyMs: {
    avg: number;
    p50: number;
    p95: number;
    samples: number;
  };
  memoryMb: {
    rss: number;
    heapUsed: number;
    heapTotal: number;
  };
  ledger: {
    paymentCount: number;
    pendingCount: number;
    verifiedCount: number;
  };
  firebaseTierAdvisory: {
    currentTier: 'spark_free_or_managed';
    status: 'healthy' | 'watch' | 'upgrade_recommended';
    recommendation: string;
    upgradeDecisionNote: string;
  };
}

export interface ReferralProfile {
  code: string;
  ownerUid: string;
  referrerName: string;
  tier: 'learner' | 'ambassador';
  discountType: 'percent' | 'fixed_rwf';
  discountValue: number;
  rewardRwfPerReferral: number;
  isActive: boolean;
  totalSignups: number;
  verifiedReferrals: number;
  earnedRwf: number;
  redeemedRwf: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ReferralRecord {
  id: string;
  referralCode: string;
  referrerUid: string;
  referrerName: string;
  referredUid: string;
  referredName: string;
  courseId?: string;
  paymentId?: string;
  discountRwf: number;
  rewardRwf: number;
  status: 'signed_up' | 'payment_pending' | 'verified' | 'rejected';
  verifiedBy?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ReferralPayoutRequest {
  id: string;
  userId: string;
  userName: string;
  referralCode: string;
  payoutType: 'momo_payout' | 'course_credit';
  provider: 'mtn_momo' | 'airtel_money' | 'course_credit';
  phoneMasked?: string;
  targetCourseId?: string;
  amountRwf: number;
  status: 'requested' | 'approved' | 'rejected';
  processedBy?: string;
  adminNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ReferralEarningsSummary {
  totalSignups: number;
  pendingCount: number;
  verifiedCount: number;
  rejectedCount: number;
  pendingRwf: number;
  earnedRwf: number;
  approvedPayoutRwf: number;
  requestedPayoutRwf: number;
  availableRwf: number;
}

export interface ReferralMilestone {
  key: 'starter' | 'builder' | 'ambassador';
  labelEn: string;
  labelRw: string;
  nextTarget: number | null;
  progressPct: number;
  isAmbassador: boolean;
}

export interface LearningStreak {
  userId: string;
  currentStreak: number;
  longestStreak: number;
  lastPracticeDate: string;
  totalPracticeDays: number;
  recentActiveDates: string[];
  updatedAt?: unknown;
}
