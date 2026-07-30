// ===== Google Sheets Tab Schemas =====

export interface Income {
  rowNumber: number;        // A: ลำดับที่
  invoiceNo: string;        // B: เลขที่เอกสาร
  date: string;             // C: วัน/เดือน/ปี
  clientName: string;       // D: ชื่อลูกค้า
  projectName: string;      // E: ชื่อโปรเจค
  taxId: string;            // F: เลขผู้เสียภาษี
  branchType: string;       // G: สำนักงานใหญ่/สาขา
  amount: number;           // H: มูลค่า
  vat: number;              // I: ภาษีมูลค่าเพิ่ม
  totalAmount: number;      // J: ยอดรวมสุทธิ
  systemRef: string;        // K: เอกสารอ้างอิงในระบบ
  invoiceRef: string;       // L: เลขที่อ้างอิง
  depositRef: string;       // M: เอกสารอ้างอิงรับมัดจำ
  status: string;           // N: สถานะ (รอเก็บเงิน / ชำระแล้ว)
  salesperson: string;      // O: พนักงานขาย
}

export interface Installment {
  invoiceNo: string;
  installmentNo: string;
  amountDue: number;
  dueDate: string;
  status: "Pending" | "Paid" | "Overdue";
  reminderSent: boolean;
  blNumber?: string;
  projectName?: string;
  clientName?: string;
}

export interface Expense {
  expenseId?: string;
  date: string;
  projectName: string;
  category: string;
  amount: number;
  description: string;
  imageUrl: string;
}

export interface Project {
  projectName: string;
  clientName: string;
  type: "Retainer" | "Project-based";
  projectManager: string;
  contractValue: number;
}

// ===== Dashboard Data Types =====

export interface KpiData {
  billedRevenue: number;
  collectedRevenue: number;
  totalExpenses: number;
  managementProfit: number;
  profitMargin: number;
  cashInBank: number;
  outstandingAR: number;
  comparisonRevenue: number;
  comparisonExpenses: number;
  comparisonProfit: number;
  cashAsOf: string | null;
  cashStale: boolean;
}

export type RevenueKpis = KpiData;

export interface MonthlyTrend {
  month: string;
  billed: number;
  collected: number;
  expenses: number;
  managementProfit: number;
}

export interface ProjectProfitability {
  projectName: string;
  clientName: string;
  projectType: string;
  projectManager: string;
  contractValue: number;
  blContractValue: number;
  billedAmount: number;
  directCosts: number;
  margin: number | null;
  marginPercent: number | null;
  status: "healthy" | "warning" | "danger" | "unverified";
  projectStatus: "running" | "closed";
  hasCostData: boolean;
}

export interface ArAgingBucket {
  bucket: string;
  amount: number;
  count: number;
}

export interface NetCashOutlook {
  month: string;       // Thai short label e.g. "พ.ค. 26"
  monthKey: string;    // "YYYY-MM"
  inflow: number;      // pending installments due this month
  fixedCost: number;   // fixed costs from Fixed_Costs tab
  net: number;         // inflow - fixedCost
  inflowItems: NetCashOutlookInflowItem[];
  fixedCostItems: NetCashOutlookFixedCostItem[];
}

export interface NetCashOutlookInflowItem {
  projectName: string;
  clientName: string;
  blNumber: string;
  amount: number;
  dueDateISO: string;
}

export interface NetCashOutlookFixedCostItem {
  category: string;
  amount: number;
  recurring: boolean;
}

export interface RevenueRecognitionPoint {
  monthKey: string;            // "YYYY-MM"
  month: string;               // Thai short label e.g. "พ.ค. 26"
  recognizedRevenue: number;   // evenly recognized always-on revenue
  fixedCost: number;           // fixed costs from Fixed_Costs tab
  netAfterFixedCost: number;   // recognizedRevenue - fixedCost
  projectCount: number;        // always-on projects recognized in this month
  projects: RevenueRecognitionProjectContribution[];
}

export interface RevenueRecognitionProjectContribution {
  projectName: string;
  recognizedRevenue: number;
}

export interface RevenueRecognitionBreakdownRow {
  projectName: string;
  recognitionPeriod: string;
  projectValue: number;
  monthlyRecognition: number;
  recognizedInSelectedPeriod: number;
  monthsCounted: number;
  totalRecognitionMonths: number;
  status: string;
}

export interface RevenueRecognitionData {
  points: RevenueRecognitionPoint[];
  breakdown: RevenueRecognitionBreakdownRow[];
}

export interface ExpenseByCategory {
  category: string;
  amount: number;
  percentage: number;
}

export interface ExpenseAnomaly {
  date: string;
  projectName: string;
  category: string;
  amount: number;
  description: string;
  imageUrl: string;
  deviation: number;
}

export interface ReceivableRow {
  blNumber: string;
  projectName: string;
  clientName: string;
  amountDue: number;
  paidAmount: number;
  outstandingAmount: number;
  dueDateISO: string | null;
  status: "Pending" | "Paid" | "Overdue";
  daysOverdue: number | null;
  manualPaid: boolean;
  reminderSent: boolean;
  source: "bl" | "missing_bl";
}

export interface DataQualityIssue {
  code:
    | "invalid_date"
    | "missing_project"
    | "invalid_amount"
    | "unknown_category"
    | "duplicate_expense"
    | "missing_bl"
    | "stale_cash"
    | "unverified_accounting_cost";
  severity: "warning" | "critical";
  sheet: string;
  row: number | null;
  message: string;
  amount?: number;
}

export interface DataHealth {
  status: "PASS" | "WARN" | "FAIL";
  issues: DataQualityIssue[];
  sourceAsOf: {
    income: string | null;
    expenses: string | null;
    bl: string | null;
    cash: string | null;
  };
  fetchedAt: string;
}

export type ReadinessStatus = "READY" | "DEGRADED" | "DISABLED";

export interface IntegrationReadiness {
  status: ReadinessStatus;
  message: string;
  missing: string[];
}

export interface SystemReadiness {
  coreDashboard: IntegrationReadiness;
  productionAuth: IntegrationReadiness;
  expenseImage: IntegrationReadiness;
  expenseOcr: IntegrationReadiness;
  manualReminder: IntegrationReadiness;
  reminderCron: IntegrationReadiness;
  googleChat: IntegrationReadiness;
  accountingControl: IntegrationReadiness;
  accountingDocuments: IntegrationReadiness;
  accountingNotifications: IntegrationReadiness;
}

// ===== MAGIC Accounting Control =====

export type AccountingRole = "finance" | "accountant";
export type AccountingDirection = "IN" | "OUT";
export type AccountingSourceType = "INCOME" | "BL" | "EXPENSE" | "MANUAL";
export type CounterpartyType = "JURISTIC" | "INDIVIDUAL" | "FOREIGN" | "GOVERNMENT" | "UNKNOWN";
export type WithholdingForm = "NONE" | "PND1" | "PND3" | "PND53" | "PND54" | "REVIEW";
export type TaxDocumentType = "RECEIPT_TAX_INVOICE" | "TAX_INVOICE" | "RECEIPT" | "INVOICE" | "OTHER" | "NONE";
export type DocumentAction = "ISSUE" | "RECEIVE" | "NOT_REQUIRED";
export type DocumentStatus = "PENDING" | "REQUESTED" | "ISSUED" | "SENT" | "RECEIVED" | "VERIFIED" | "NOT_REQUIRED";
export type WithholdingAction = "ISSUE" | "RECEIVE" | "NOT_REQUIRED" | "REVIEW";
export type WithholdingStatus = "PENDING" | "REQUESTED" | "ISSUED" | "SENT" | "RECEIVED" | "VERIFIED" | "NOT_REQUIRED" | "REVIEW";
export type VatCreditEligibility = "YES" | "NO" | "REVIEW" | "NOT_APPLICABLE";
export type AccountingReviewStatus = "NEW" | "NEEDS_REVIEW" | "READY_TO_SUBMIT" | "SUBMITTED" | "NEEDS_FIX" | "CLOSED" | "ACCEPTED_EXCEPTION";

export interface AccountingDocument {
  accountingKey: string;
  direction: AccountingDirection;
  sourceType: AccountingSourceType;
  sourceId: string;
  sourceRow: number;
  accountingPeriod: string;
  transactionDate: string;
  paymentDate: string;
  taxPointDate: string;
  counterpartyName: string;
  taxId: string;
  branch: string;
  counterpartyType: CounterpartyType;
  project: string;
  description: string;
  taxBase: number;
  vatAmount: number;
  grossAmount: number;
  whtForm: WithholdingForm;
  whtRate: number | null;
  whtAmount: number;
  netCash: number;
  taxDocumentType: TaxDocumentType;
  taxDocumentAction: DocumentAction;
  taxDocumentStatus: DocumentStatus;
  taxDocumentNo: string;
  taxDocumentDate: string;
  taxDocumentUrl: string;
  whtAction: WithholdingAction;
  whtStatus: WithholdingStatus;
  whtCertificateNo: string;
  whtCertificateDate: string;
  whtCertificateUrl: string;
  paymentProofUrl: string;
  vatCreditEligible: VatCreditEligibility;
  magicIdentityVerified: boolean;
  foreignTaxReview: boolean;
  responsibleEmail: string;
  internalCutoff: string;
  submittedAt: string;
  reviewStatus: AccountingReviewStatus;
  reviewedAt: string;
  reviewedBy: string;
  notes: string;
  retentionUntil: string;
  updatedAt: string;
}

export type ComplianceObligation = "DOC_CUTOFF" | "PP30" | "PND1" | "PND3" | "PND53" | "SSO" | "PP36" | "PND54" | "OTHER";
export type ComplianceApplicability = "REQUIRED" | "NOT_REQUIRED" | "REVIEW";
export type ComplianceStatus = "NOT_STARTED" | "PREPARING" | "HANDED_OFF" | "FILED" | "PAID" | "VERIFIED" | "OVERDUE" | "NOT_REQUIRED";

export interface AccountingCompliance {
  complianceKey: string;
  period: string;
  obligation: ComplianceObligation;
  applicability: ComplianceApplicability;
  internalDueDate: string;
  legalDueDate: string;
  dueSourceUrl: string;
  status: ComplianceStatus;
  responsibleEmail: string;
  submittedAt: string;
  filedAt: string;
  paidAt: string;
  evidenceUrl: string;
  confirmedBy: string;
  confirmedAt: string;
  notes: string;
  updatedAt: string;
}

export interface AccountingActivity {
  eventId: string;
  entityType: "DOCUMENT" | "COMPLIANCE" | "MIGRATION";
  entityId: string;
  action: string;
  fromStatus: string;
  toStatus: string;
  actorEmail: string;
  createdAt: string;
  note: string;
}

export interface AccountingSummary {
  missingDocuments: number;
  pendingWhtCertificates: number;
  pendingWhtAmount: number;
  readyToSubmit: number;
  overdueDocuments: number;
  unverifiedInputVat: number;
  foreignTaxReviews: number;
  complianceDueSoon: number;
  overdueCompliance: number;
  criticalIssues: number;
  asOf: string;
}

export interface AccountingDashboardData {
  summary: AccountingSummary;
  documents: AccountingDocument[];
  compliance: AccountingCompliance[];
  canEdit: boolean;
  role: AccountingRole;
}

// ===== OCR Types =====

export interface OcrResult {
  date: string;
  amount: number;
  category: string;
  description: string;
}

// ===== Form Types =====

export interface ExpenseFormData {
  date: string;
  projectName: string;
  category: string;
  amount: number;
  description: string;
  imageFile?: File;
}
