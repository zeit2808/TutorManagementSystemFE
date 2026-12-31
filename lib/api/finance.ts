import { apiRequest } from "./http";
import type {
  BalanceFilter,
  BalanceHistory,
  BankTransfer,
  BankTransferFilter,
  ChargeFilter,
  ClassFeePreview,
  ClassFeeRow,
  DiscountKind,
  FinanceSettings,
  Guid,
  IsoDate,
  MyTuition,
  PaymentIntent,
  PaymentMethod,
  PaymentProvider,
  PaymentProviderMode,
  Receipt,
  Refund,
  RefundFilter,
  RefundTransfer,
  ShadowReport,
  StudentTuition,
  TuitionCharge,
  TuitionPage,
  TuitionSummary,
} from "./types";

export interface RecordPaymentInput {
  amount: number;
  method: PaymentMethod;
  receivedOn?: IsoDate;
  payerName?: string;
  note?: string;
  chargeIds?: Guid[];
  requestId?: Guid;
}

export interface AddDiscountInput {
  classId: Guid;
  kind: DiscountKind;
  value: number;
  fromDate: IsoDate;
  toDate?: IsoDate | null;
  reason: string;
}

export interface BalanceQuery {
  kind?: BalanceFilter;
  from?: IsoDate;
  to?: IsoDate;
  page?: number;
  pageSize?: number;
}

export interface RefundInput {
  amount: number;
  method: PaymentMethod;
  reason: string;
  requestId: Guid;
  bankBin?: string;
  accountNumber?: string;
  accountName?: string;
}

/** Tuition (docs/HOC-PHI.md). Teachers get 403 on every center route. */
export const financeApi = {
  summary(centerId: Guid) {
    return apiRequest<TuitionSummary>(`/centers/${centerId}/tuition/summary`);
  },
  classFees(centerId: Guid) {
    return apiRequest<ClassFeeRow[]>(`/centers/${centerId}/tuition/classes`);
  },
  setClassFee(centerId: Guid, classId: Guid, input: { monthlyFee: number; termMonths: number; correctCurrentCycle: boolean }) {
    return apiRequest<ClassFeeRow>(`/centers/${centerId}/classes/${classId}/fee`, { method: "PUT", body: input });
  },
  /** Who would be billed how much, without saving anything. */
  previewClassFee(centerId: Guid, classId: Guid, input: { monthlyFee: number; termMonths: number; correctCurrentCycle: boolean }) {
    return apiRequest<ClassFeePreview>(`/centers/${centerId}/classes/${classId}/fee/preview`, { method: "POST", body: input });
  },
  charges(centerId: Guid, query: { status?: ChargeFilter; classId?: Guid; studentId?: Guid; search?: string; page?: number; pageSize?: number } = {}) {
    return apiRequest<TuitionPage<TuitionCharge>>(`/centers/${centerId}/tuition/charges`, { query });
  },
  adjustCharge(centerId: Guid, chargeId: Guid, input: { amount: number; sessions?: number | null; reason?: string | null }) {
    return apiRequest<TuitionCharge>(`/centers/${centerId}/tuition/charges/${chargeId}/adjustment`, { method: "PUT", body: input });
  },
  /** H20: give back part of what a student who left mid-cycle had paid, as credit; amount 0 takes it back. */
  setLeavingCredit(centerId: Guid, chargeId: Guid, input: { amount: number; reason?: string | null }) {
    return apiRequest<TuitionCharge>(`/centers/${centerId}/tuition/charges/${chargeId}/leaving-credit`, { method: "PUT", body: input });
  },
  student(centerId: Guid, studentId: Guid) {
    return apiRequest<StudentTuition>(`/centers/${centerId}/students/${studentId}/tuition`);
  },
  createPaymentIntent(centerId: Guid, studentId: Guid, chargeIds: Guid[] = []) {
    return apiRequest<PaymentIntent>(`/centers/${centerId}/students/${studentId}/payment-intents`, { method: "POST", body: { chargeIds } });
  },
  recordPayment(centerId: Guid, studentId: Guid, input: RecordPaymentInput) {
    return apiRequest<Receipt>(`/centers/${centerId}/students/${studentId}/receipts`, { method: "POST", body: input });
  },
  receipts(centerId: Guid, query: { from?: IsoDate; to?: IsoDate; method?: PaymentMethod; search?: string; includeVoided?: boolean; page?: number; pageSize?: number } = {}) {
    return apiRequest<TuitionPage<Receipt>>(`/centers/${centerId}/receipts`, { query });
  },
  receipt(centerId: Guid, receiptId: Guid) {
    return apiRequest<Receipt>(`/centers/${centerId}/receipts/${receiptId}`);
  },
  voidReceipt(centerId: Guid, receiptId: Guid, input: { reason: string; currentPassword: string }) {
    return apiRequest<Receipt>(`/centers/${centerId}/receipts/${receiptId}/void`, { method: "POST", body: input });
  },
  addDiscount(centerId: Guid, studentId: Guid, input: AddDiscountInput) {
    return apiRequest<StudentTuition>(`/centers/${centerId}/students/${studentId}/discounts`, { method: "POST", body: input });
  },
  revokeDiscount(centerId: Guid, discountId: Guid) {
    return apiRequest<StudentTuition>(`/centers/${centerId}/discounts/${discountId}/revoke`, { method: "POST" });
  },
  settings(centerId: Guid) {
    return apiRequest<FinanceSettings>(`/centers/${centerId}/tuition/settings`);
  },
  /** Changing the bank account needs the owner and `currentPassword` (D7); every owner is emailed. */
  updateSettings(centerId: Guid, input: Omit<FinanceSettings, "version"> & { expectedVersion: number; currentPassword?: string }) {
    return apiRequest<FinanceSettings>(`/centers/${centerId}/tuition/settings`, { method: "PUT", body: input });
  },
  // ---------------- bank feed (docs/THANH-TOAN-QR-KE-HOACH.md) ----------------
  paymentProvider(centerId: Guid) {
    return apiRequest<PaymentProvider>(`/centers/${centerId}/tuition/payment-provider`);
  },
  /** Owner only, with the password. Leave secrets empty to keep the stored ones. Auto only from Shadow. */
  savePaymentProvider(centerId: Guid, input: { currentPassword: string; mode: PaymentProviderMode; webhookSecret?: string; apiToken?: string; expectedVersion: number }) {
    return apiRequest<PaymentProvider>(`/centers/${centerId}/tuition/payment-provider`, { method: "PUT", body: input });
  },
  pullNow(centerId: Guid) {
    return apiRequest<PaymentProvider>(`/centers/${centerId}/tuition/payment-provider/pull`, { method: "POST" });
  },
  shadowReport(centerId: Guid, from: IsoDate, to: IsoDate) {
    return apiRequest<ShadowReport>(`/centers/${centerId}/tuition/payment-provider/shadow-report`, { query: { from, to } });
  },
  bankTransfers(centerId: Guid, query: { status?: BankTransferFilter; page?: number; pageSize?: number } = {}) {
    return apiRequest<TuitionPage<BankTransfer>>(`/centers/${centerId}/bank-transactions`, { query });
  },
  assignTransfer(centerId: Guid, transferId: Guid, input: { studentId: Guid; expectedVersion: number; chargeIds?: Guid[] }) {
    return apiRequest<BankTransfer>(`/centers/${centerId}/bank-transactions/${transferId}/assign`, { method: "POST", body: input });
  },
  ignoreTransfer(centerId: Guid, transferId: Guid, input: { reason: string; expectedVersion: number }) {
    return apiRequest<BankTransfer>(`/centers/${centerId}/bank-transactions/${transferId}/ignore`, { method: "POST", body: input });
  },
  /** Takes back "not tuition". */
  reopenTransfer(centerId: Guid, transferId: Guid, input: { reason: string; expectedVersion: number }) {
    return apiRequest<BankTransfer>(`/centers/${centerId}/bank-transactions/${transferId}/reopen`, { method: "POST", body: input });
  },
  resolveHeldTransfer(centerId: Guid, transferId: Guid, input: { isDuplicate: boolean; reason: string; expectedVersion: number }) {
    return apiRequest<BankTransfer>(`/centers/${centerId}/bank-transactions/${transferId}/resolve-held`, { method: "POST", body: input });
  },
  retryTransfer(centerId: Guid, transferId: Guid, expectedVersion: number) {
    return apiRequest<BankTransfer>(`/centers/${centerId}/bank-transactions/${transferId}/retry`, { method: "POST", body: { expectedVersion } });
  },
  // ---------------- student balance (docs/SO-DU-HOC-SINH-KE-HOACH.md) ----------------
  balance(centerId: Guid, studentId: Guid, query: BalanceQuery = {}) {
    return apiRequest<BalanceHistory>(`/centers/${centerId}/students/${studentId}/balance`, { query: { ...query } });
  },
  createTopUp(centerId: Guid, studentId: Guid, amount: number) {
    return apiRequest<PaymentIntent>(`/centers/${centerId}/students/${studentId}/top-ups`, { method: "POST", body: { amount } });
  },
  requestRefund(centerId: Guid, studentId: Guid, input: RefundInput) {
    return apiRequest<Refund>(`/centers/${centerId}/students/${studentId}/refunds`, { method: "POST", body: input });
  },
  refunds(centerId: Guid, query: { status?: RefundFilter; studentId?: Guid; page?: number; pageSize?: number } = {}) {
    return apiRequest<TuitionPage<Refund>>(`/centers/${centerId}/refunds`, { query });
  },
  approveRefund(centerId: Guid, refundId: Guid, currentPassword: string) {
    return apiRequest<Refund>(`/centers/${centerId}/refunds/${refundId}/approve`, { method: "POST", body: { currentPassword } });
  },
  rejectRefund(centerId: Guid, refundId: Guid, reason: string) {
    return apiRequest<Refund>(`/centers/${centerId}/refunds/${refundId}/reject`, { method: "POST", body: { reason } });
  },
  /** After approval: owner only, and only when nothing has been transferred. */
  withdrawRefund(centerId: Guid, refundId: Guid, input: { reason: string; confirmNotTransferred: boolean }) {
    return apiRequest<Refund>(`/centers/${centerId}/refunds/${refundId}/withdraw`, { method: "POST", body: input });
  },
  refundTransfer(centerId: Guid, refundId: Guid) {
    return apiRequest<RefundTransfer>(`/centers/${centerId}/refunds/${refundId}/transfer`);
  },
  confirmRefundPaid(centerId: Guid, refundId: Guid, input: { paidOn: IsoDate; note?: string; currentPassword: string }) {
    return apiRequest<Refund>(`/centers/${centerId}/refunds/${refundId}/paid`, { method: "POST", body: input });
  },
  myBalance(studentId: Guid, query: BalanceQuery = {}) {
    return apiRequest<BalanceHistory>(`/me/tuition/students/${studentId}/balance`, { query: { ...query } });
  },
  createMyTopUp(studentId: Guid, amount: number) {
    return apiRequest<PaymentIntent>(`/me/tuition/students/${studentId}/top-ups`, { method: "POST", body: { amount } });
  },
  myRefunds(studentId: Guid, query: { page?: number; pageSize?: number } = {}) {
    return apiRequest<TuitionPage<Refund>>(`/me/tuition/students/${studentId}/refunds`, { query });
  },
  requestMyRefund(studentId: Guid, input: RefundInput) {
    return apiRequest<Refund>(`/me/tuition/students/${studentId}/refunds`, { method: "POST", body: input });
  },
  withdrawMyRefund(studentId: Guid, refundId: Guid) {
    return apiRequest<Refund>(`/me/tuition/students/${studentId}/refunds/${refundId}/withdraw`, { method: "POST" });
  },
  myTuition() {
    return apiRequest<MyTuition>(`/me/tuition`);
  },
  createMyPaymentIntent(studentId: Guid, chargeIds: Guid[] = []) {
    return apiRequest<PaymentIntent>(`/me/tuition/students/${studentId}/payment-intents`, { method: "POST", body: { chargeIds } });
  },
};
