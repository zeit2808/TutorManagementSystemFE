export type Guid = string;
export type IsoDate = string;
export type IsoDateTime = string;
export type LocalTime = string;

export interface ApiFieldError {
  code: string;
  message: string;
  field?: string | null;
}

export interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T | null;
  errors: ApiFieldError[] | null;
  traceId: string;
}

export interface TokenResponse {
  tokenType: "Bearer" | string;
  accessToken: string;
  expiresIn: number;
}

export interface CenterContext {
  centerId: Guid;
  displayName: string;
  role: string;
  status: string;
  canAccess: boolean;
}

export interface Center {
  id: Guid;
  legalName: string;
  displayName: string;
  taxCode: string;
  businessRegistrationNumber: string | null;
  address: string;
  contactEmail: string;
  contactPhone: string;
  status: string;
  createdAtUtc: IsoDateTime;
  reviewedAtUtc: IsoDateTime | null;
  reviewNote: string | null;
  /** D4: the owner opted in to the public directory. */
  listedInDirectory?: boolean;
}

export interface CenterStatusChange {
  fromStatus: string | null;
  toStatus: string;
  actorUserId: Guid | null;
  actorName?: string | null;
  note: string | null;
  changedAtUtc: IsoDateTime;
}

export interface CenterChangeProposal {
  legalName: string;
  displayName: string;
  taxCode: string;
  businessRegistrationNumber: string | null;
  registeredAddress: string;
  contactEmail: string;
  contactPhone: string;
}

export interface CenterChangeRequest {
  id: Guid;
  centerId?: Guid;
  /** Filled on the platform review queue. */
  centerName?: string | null;
  original: CenterChangeProposal;
  proposed: CenterChangeProposal;
  reason: string;
  evidenceReference: string;
  status: string;
  requestedByUserId: Guid;
  requestedByName?: string | null;
  createdAtUtc: IsoDateTime;
  reviewedByUserId: Guid | null;
  reviewedByName?: string | null;
  reviewedAtUtc: IsoDateTime | null;
  reviewNote: string | null;
}

export interface Room {
  id: Guid;
  code: string;
  name: string;
  locationNote: string | null;
  isActive: boolean;
  version: number;
}

export interface Subject {
  id: Guid;
  code: string;
  name: string;
  description: string | null;
  isActive: boolean;
  version: number;
}

export interface TeachingPage<T> {
  page: number;
  pageSize: number;
  totalCount: number;
  items: T[];
}

export interface TeachingClass {
  id: Guid;
  subjectId: Guid;
  code: string;
  name: string;
  maxStudents: number;
  enrolledCount: number;
  registrationOpen: boolean;
  isActive: boolean;
  version: number;
}

export interface Student {
  id: Guid;
  hasAccount: boolean;
  code: string;
  fullName: string;
  /** Required for new records (D5); older records may not have it yet. */
  parentName?: string | null;
  /** Normalized +84 mobile number. */
  parentPhone?: string | null;
  isActive: boolean;
  version: number;
  /** M3: set when this profile was merged into another one (it is archived). */
  mergedIntoStudentId?: Guid | null;
  /** M3: another profile here that is probably the same student; the center decides. */
  duplicateCandidateId?: Guid | null;
  duplicateCandidateCode?: string | null;
  duplicateCandidateName?: string | null;
  /** SameName / SamePhone = only the name or the parent phone matches (hints); SameAccount = proved by an activation link. */
  duplicateReason?: "SameName" | "SamePhone" | "SameAccount" | null;
  /** The latest activation link of a profile without a login. */
  activation?: ActivationStatus | null;
}

export interface ActivationStatus {
  state: "Active" | "Used" | "Declined" | "Revoked" | "Expired";
  createdAtUtc: IsoDateTime;
  expiresAtUtc: IsoDateTime;
  usedAtUtc?: IsoDateTime | null;
  declinedAtUtc?: IsoDateTime | null;
}

/** Returned once when created; the token cannot be read again. */
export interface ActivationLink {
  studentId: Guid;
  studentCode: string;
  fullName: string;
  token: string;
  expiresAtUtc: IsoDateTime;
}

export interface ActivationPreview {
  centerName: string;
  studentCode: string;
  fullName: string;
  classNames: string[];
  alreadyLinkedToYou: boolean;
}

export interface ActivationResult {
  centerId: Guid;
  studentId: Guid;
  centerName: string;
  studentCode: string;
}

export interface ClassInvite {
  id: Guid;
  classId: Guid;
  token: string;
  code: string;
  expiresAtUtc: IsoDateTime;
  maxUses?: number | null;
  useCount: number;
  createdAtUtc: IsoDateTime;
  revokedAtUtc?: IsoDateTime | null;
  isActive: boolean;
}

export interface ClassInvitePreview {
  centerId: Guid;
  centerName: string;
  classId: Guid;
  className: string;
  subjectName: string;
  teacherNames: string[];
  weeklySchedule: WeeklySlot[];
  startDate: IsoDate | null;
  endDate: IsoDate | null;
  seatsLeft: number;
  expiresAtUtc: IsoDateTime;
  hasProfileHere: boolean;
  alreadyInClass: boolean;
  profileName?: string | null;
  parentName?: string | null;
  parentPhone?: string | null;
}

export interface ClassInviteJoinResult {
  centerId: Guid;
  classId: Guid;
  studentId: Guid;
  studentCode: string;
  createdProfile: boolean;
  otherCenterConflictCount: number;
}

export interface ClassInviteJoin {
  id: Guid;
  classId: Guid;
  studentId: Guid;
  studentCode: string;
  fullName: string;
  createdProfile: boolean;
  hadConflicts: boolean;
  joinedAtUtc: IsoDateTime;
}

export interface MergeResult {
  targetStudentId: Guid;
  sourceStudentId: Guid;
  movedEnrollments: number;
  movedAttendance: number;
}

export interface Teacher {
  id: Guid;
  /** Linked login; that person sees their sessions and takes their own attendance. */
  userId?: Guid | null;
  code: string;
  fullName: string;
  isActive: boolean;
  version: number;
}

export interface Enrollment {
  id: Guid;
  studentId: Guid;
  status: string;
  enrolledAtUtc: IsoDateTime;
  withdrawnAtUtc: IsoDateTime | null;
  withdrawalReason?: string | null;
  /** B5: sessions of the class that clash with another center (count only). */
  otherCenterConflictCount?: number | null;
}

/** One student's attendance in a class, counted from submitted sheets only. */
export interface ClassAttendanceStudent {
  studentId: Guid;
  fullName: string;
  parentPhone?: string | null;
  /** Still in the class now. */
  isEnrolled: boolean;
  enrolledAtUtc: IsoDateTime;
  withdrawnAtUtc?: IsoDateTime | null;
  sessions: number;
  present: number;
  late: number;
  excusedAbsent: number;
  unexcusedAbsent: number;
  /** Submitted as "Chưa điểm danh". */
  unmarked: number;
  lastAbsentAtUtc?: IsoDateTime | null;
}

export interface ClassAttendanceSummary {
  classId: Guid;
  fromUtc?: IsoDateTime | null;
  toUtc?: IsoDateTime | null;
  submittedSessions: number;
  students: ClassAttendanceStudent[];
}

export interface ClassStudent {
  enrollmentId: Guid;
  studentId: Guid;
  studentCode: string;
  fullName: string;
  status: string;
  enrolledAtUtc: IsoDateTime;
  withdrawnAtUtc: IsoDateTime | null;
  withdrawalReason?: string | null;
  withdrawnByName?: string | null;
}

export interface TeachingSession {
  id: Guid;
  classId: Guid;
  teacherId: Guid;
  roomId: Guid;
  startUtc: IsoDateTime;
  endUtc: IsoDateTime;
  seriesId: Guid | null;
  occurrenceDate: IsoDate | null;
  isRescheduled: boolean;
  isActive: boolean;
  version: number;
  /** Scheduled, Cancelled (before it started) or NotHeld (recorded after it started). */
  status?: SessionStatus;
  cancellationReason?: string | null;
  notHeldReason?: string | null;
  rescheduleReason?: string | null;
  statusChangedAtUtc?: IsoDateTime | null;
  /** Set when this session makes up for a cancelled or not-held one. */
  makeupForSessionId?: Guid | null;
  /** B6: the time before the latest reschedule, on read endpoints. */
  previousStartUtc?: IsoDateTime | null;
  previousEndUtc?: IsoDateTime | null;
  /** Display names resolved by the server on read endpoints; absent on write responses. */
  classCode?: string;
  className?: string;
  teacherName?: string;
  roomName?: string;
}

export type SessionStatus = "Scheduled" | "Cancelled" | "NotHeld";

export interface RegistrationCenter {
  id: Guid;
  name: string;
}

export interface DirectoryCenter {
  id: Guid;
  name: string;
  openClassCount: number;
  subjects: string[];
}

export interface WeeklySlot {
  weekday: string;
  startTime: LocalTime;
  durationMinutes: number;
}

export interface DirectoryClass {
  id: Guid;
  name: string;
  subjectName: string;
  teacherNames: string[];
  weeklySchedule: WeeklySlot[];
  startDate: IsoDate | null;
  endDate: IsoDate | null;
  seatsLeft: number;
}

export interface DirectoryCenterDetail {
  id: Guid;
  name: string;
  classes: DirectoryClass[];
}

export interface ScheduleSeries {
  id: Guid;
  classId: Guid;
  teacherId: Guid;
  roomId: Guid;
  timeZoneId: string;
  startDate: IsoDate;
  endDate: IsoDate;
  localStartTime: LocalTime;
  durationMinutes: number;
  weekdays: string[];
  excludedDates: IsoDate[];
  generatedSessionCount: number;
  stoppedFromDate: IsoDate | null;
  replacesSeriesId: Guid | null;
  version: number;
  /** Display names resolved by the server on read endpoints; absent on write responses. */
  classCode?: string;
  className?: string;
  teacherName?: string;
  roomName?: string;
}

export interface ScheduleConflict {
  resourceType: string;
  existingSessionId: Guid | null;
}

export interface ScheduleOccurrence {
  occurrenceDate: IsoDate;
  startUtc: IsoDateTime;
  endUtc: IsoDateTime;
  conflicts: ScheduleConflict[];
}

export interface SchedulePreview {
  sessionCount: number;
  occurrences: ScheduleOccurrence[];
}

export interface ScheduleSeriesCreated {
  series: ScheduleSeries;
  sessionsCreated: number;
  firstStartUtc: IsoDateTime;
  lastEndUtc: IsoDateTime;
  replayed: boolean;
}

export interface ScheduleSeriesStopped {
  series: ScheduleSeries;
  sessionsCancelled: number;
}

export interface ScheduleSeriesReplaced {
  previousSeries: ScheduleSeries;
  replacement: ScheduleSeriesCreated;
  sessionsCancelled: number;
}

export type AttendanceMark =
  | "Unknown"
  | "Present"
  | "ExcusedAbsent"
  | "UnexcusedAbsent"
  | "Late";

export interface AttendanceStudent {
  studentId: Guid;
  studentCode: string;
  fullName: string;
  mark: AttendanceMark;
  note: string | null;
  /** B8: the center approved this student's absence request. */
  excusedAbsenceApproved?: boolean;
}

export interface AttendanceSheet {
  sessionId: Guid;
  classId: Guid;
  startUtc: IsoDateTime;
  status: string;
  version: number;
  actualTeacherId: Guid | null;
  note: string | null;
  submittedAtUtc: IsoDateTime | null;
  students: AttendanceStudent[];
  classCode?: string;
  className?: string;
  actualTeacherName?: string;
}

export interface AttendanceSnapshotStudent {
  studentId: Guid;
  mark: AttendanceMark;
  note: string | null;
}

export interface AttendanceSnapshot {
  status: string;
  actualTeacherId: Guid | null;
  note: string | null;
  students: AttendanceSnapshotStudent[];
}

export interface AttendanceRevision {
  version: number;
  action: string;
  actorUserId: Guid;
  reason: string | null;
  createdAtUtc: IsoDateTime;
  before: AttendanceSnapshot;
  after: AttendanceSnapshot;
  actorName?: string | null;
}

export interface OpenClass {
  id: Guid;
  subjectId: Guid;
  code: string;
  name: string;
  maxStudents: number;
  enrolledCount: number;
  registrationOpen: boolean;
}

export type ClassApplicationStatus = "Pending" | "Approved" | "Rejected";

export interface ClassApplication {
  id: Guid;
  submissionId: Guid;
  classId: Guid;
  fullName: string;
  status: ClassApplicationStatus | string;
  submittedAtUtc: IsoDateTime;
  reviewedAtUtc: IsoDateTime | null;
  reviewReason: string | null;
  classCode?: string;
  className?: string;
  parentName?: string | null;
  parentPhone?: string | null;
  reviewedByName?: string | null;
  /** After approval: sessions that clash with another center (count only, B5). */
  otherCenterConflictCount?: number | null;
}

export interface StudentSession {
  id: Guid;
  classId: Guid;
  teacherId: Guid;
  roomId: Guid;
  startUtc: IsoDateTime;
  endUtc: IsoDateTime;
  status?: SessionStatus;
  statusReason?: string | null;
  isRescheduled?: boolean;
  rescheduleReason?: string | null;
  isMakeup?: boolean;
  /** Display names resolved by the server on read endpoints; absent on write responses. */
  classCode?: string;
  className?: string;
  teacherName?: string;
  roomName?: string;
}

export interface CenterInvitation {
  invitationId: Guid;
  centerId: Guid;
  email: string;
  role: string;
  expiresAtUtc: IsoDateTime;
}

export interface AcceptedInvitation {
  userId: Guid;
  centerId: Guid;
  email: string;
  role: string;
}

export interface CurrentUser {
  id: Guid;
  username?: string | null;
  /** Optional name the account owner chose; clients fall back to the username, then the email. */
  displayName?: string | null;
  email: string;
  /** Stored as +84…; null only for student (Google) accounts. */
  phoneNumber?: string | null;
  emailVerified: boolean;
  roles: string[];
  hasPassword: boolean;
  hasGoogle: boolean;
}

export interface UpdateMyProfileInput {
  displayName: string | null;
  phoneNumber: string | null;
}

export interface EmailChangeStarted {
  newEmail: string;
  expiresAtUtc: IsoDateTime;
  resendAvailableAtUtc: IsoDateTime;
}

export type CenterMemberRole = "CenterOwner" | "CenterAdmin" | "Teacher" | "Staff";
export type AssignableMemberRole = Exclude<CenterMemberRole, "CenterOwner">;

export interface CenterMember {
  membershipId: Guid;
  userId: Guid;
  username?: string | null;
  email: string;
  role: CenterMemberRole | string;
  isActive: boolean;
  joinedAtUtc: IsoDateTime;
}

export interface MemberInvitation {
  id: Guid;
  email: string;
  role: CenterMemberRole | string;
  createdAtUtc: IsoDateTime;
  expiresAtUtc: IsoDateTime;
  accountExists: boolean;
}

export interface InvitationPreview {
  centerId: Guid;
  centerName: string;
  email: string;
  role: CenterMemberRole | string;
  expiresAtUtc: IsoDateTime;
  accountExists: boolean;
}

export interface AcceptedMembership {
  centerId: Guid;
  centerName: string;
  role: CenterMemberRole | string;
}

export interface MyTeaching {
  teacher?: Teacher | null;
  sessions: TeachingSession[];
}

/* ---- QUY-TAC: personal schedule, conflicts, schedule changes, student requests ---- */

export type ScheduleRole = "Student" | "Teacher";

export interface MyScheduleEntry {
  sessionId: Guid;
  centerId: Guid;
  role: ScheduleRole | string;
  classId: Guid;
  startUtc: IsoDateTime;
  endUtc: IsoDateTime;
  status: SessionStatus | string;
  centerName?: string | null;
  classCode?: string | null;
  className?: string | null;
  teacherName?: string | null;
  roomName?: string | null;
  statusReason?: string | null;
  isRescheduled: boolean;
  rescheduleReason?: string | null;
  previousStartUtc?: IsoDateTime | null;
  previousEndUtc?: IsoDateTime | null;
  isMakeup: boolean;
  /** Other active entries (any center) at the same time. */
  overlapsWith: Guid[];
  absenceRequestStatus?: "Pending" | "Approved" | string | null;
}

export interface MySchedule {
  entries: MyScheduleEntry[];
  centers: Array<{ id: Guid; name: string }>;
}

export interface ConflictItem {
  startUtc: IsoDateTime;
  endUtc: IsoDateTime;
  classId: Guid;
  otherStartUtc: IsoDateTime;
  otherEndUtc: IsoDateTime;
  sameCenter: boolean;
  otherClassCode?: string | null;
  otherClassName?: string | null;
  otherCenterName?: string | null;
  betweenSelected?: boolean;
}

/** B5: what joining a class clashes with; other centers only as a count. */
export interface ScheduleCheck {
  sameCenterConflicts: ConflictItem[];
  otherCenterConflictCount: number;
}

export interface ApplicationCheck {
  classes: Array<{ classId: Guid; conflicts: ConflictItem[] }>;
}

export interface SessionImpactStudent {
  studentId: Guid;
  studentCode: string;
  fullName: string;
  otherClassCode: string;
  otherClassName: string;
  otherStartUtc: IsoDateTime;
  otherEndUtc: IsoDateTime;
}

export interface SessionImpact {
  affectedStudentCount: number;
  isUrgent: boolean;
  sameCenterConflicts: SessionImpactStudent[];
  otherCenterConflictStudentCount: number;
  studentsWithoutAccount: number;
  /** Sessions the same teacher (same login) teaches at other centers in that time. Omitted when 0. */
  teacherSessionsElsewhere?: number;
}

export type ScheduleChangeKind =
  | "SessionAdded"
  | "SessionRescheduled"
  | "SessionReassigned"
  | "SessionCancelled"
  | "SessionNotHeld"
  | "MakeupScheduled"
  | "SeriesStopped"
  | "SeriesReplaced"
  | "StudentEnrolled";

export interface NoticeResponseCounts {
  notified: number;
  withoutAccount: number;
  seen: number;
  acknowledged: number;
  pendingRequests: number;
  requestsByKind: Record<string, number>;
}

export interface ScheduleChange {
  id: Guid;
  kind: ScheduleChangeKind | string;
  classId: Guid;
  sessionId: Guid | null;
  seriesId: Guid | null;
  oldStartUtc: IsoDateTime | null;
  oldEndUtc: IsoDateTime | null;
  newStartUtc: IsoDateTime | null;
  newEndUtc: IsoDateTime | null;
  reason: string | null;
  isUrgent: boolean;
  affectedSessionCount: number;
  firstAffectedStartUtc: IsoDateTime | null;
  createdAtUtc: IsoDateTime;
  classCode?: string | null;
  className?: string | null;
  oldTeacherName?: string | null;
  newTeacherName?: string | null;
  oldRoomName?: string | null;
  newRoomName?: string | null;
  actorName?: string | null;
  responses?: NoticeResponseCounts | null;
}

export interface MyNotice {
  id: Guid;
  centerId: Guid;
  classId: Guid;
  kind: ScheduleChangeKind | string;
  sessionId: Guid | null;
  oldStartUtc: IsoDateTime | null;
  oldEndUtc: IsoDateTime | null;
  newStartUtc: IsoDateTime | null;
  newEndUtc: IsoDateTime | null;
  reason: string | null;
  isUrgent: boolean;
  affectedSessionCount: number;
  firstAffectedStartUtc: IsoDateTime | null;
  conflictCount: number;
  createdAtUtc: IsoDateTime;
  seenAtUtc: IsoDateTime | null;
  response: "None" | "Acknowledged" | "Requested" | string;
  centerName?: string | null;
  classCode?: string | null;
  className?: string | null;
}

export interface MyNoticePage {
  page: number;
  pageSize: number;
  totalCount: number;
  unreadCount: number;
  items: MyNotice[];
}

export type StudentRequestKind = "ExcusedAbsence" | "Makeup" | "Transfer" | "Withdrawal";
export type StudentRequestStatus = "Pending" | "Approved" | "Rejected" | "Cancelled";

export interface StudentRequest {
  id: Guid;
  centerId: Guid;
  kind: StudentRequestKind | string;
  status: StudentRequestStatus | string;
  classId: Guid;
  sessionId: Guid | null;
  targetClassId: Guid | null;
  studentId: Guid;
  reason: string;
  submittedAtUtc: IsoDateTime;
  reviewedAtUtc: IsoDateTime | null;
  reviewNote: string | null;
  version: number;
  centerName?: string | null;
  classCode?: string | null;
  className?: string | null;
  targetClassCode?: string | null;
  targetClassName?: string | null;
  sessionStartUtc?: IsoDateTime | null;
  sessionEndUtc?: IsoDateTime | null;
  studentCode?: string | null;
  studentName?: string | null;
  reviewedByName?: string | null;
  otherCenterConflictCount?: number | null;
}

// ---------------- Tuition (docs/HOC-PHI.md) ----------------

export type ChargeStatus = "Paid" | "Partial" | "Unpaid" | "Overdue";
export type ChargeFilter = "All" | "Open" | "Overdue" | "Paid" | "Missed";
export type PaymentMethod = "Cash" | "BankTransfer";
export type DiscountKind = "Percent" | "Amount";
export type MissedKind = "ExcusedAbsent" | "UnexcusedAbsent" | "Cancelled" | "NotHeld";

export type ReceiptSource = "Manual" | "Auto";

/** Off: nothing is pulled. Shadow: pulled and matched on paper only. Auto: matches become receipts. */
export type PaymentProviderMode = "Off" | "Shadow" | "Auto";

export interface PaymentProvider {
  configured: boolean;
  provider: string;
  mode: PaymentProviderMode;
  bankBin: string | null;
  accountNumber: string | null;
  accountMatchesSettings: boolean;
  webhookPath: string | null;
  hasWebhookSecret: boolean;
  hasApiToken: boolean;
  invalidSignatureCount: number;
  lastInvalidSignatureAtUtc: string | null;
  lastPulledAtUtc: string | null;
  lastPullError: string | null;
  updatedAtUtc: string | null;
  version: number;
}

export type ShadowVerdict = "Match" | "DifferentStudent" | "MissingManual" | "ManualOnly" | "BothSkipped" | "NotEvaluated";

export interface ShadowReportRow {
  transactionId: Guid;
  transactedAtUtc: string;
  amount: number;
  content: string;
  referenceCode: string | null;
  shadowOutcome: string | null;
  shadowReason: string | null;
  expectedStudentCode: string | null;
  expectedStudentName: string | null;
  manualReceiptId: Guid | null;
  manualReceiptNumber: string | null;
  manualStudentName: string | null;
  verdict: ShadowVerdict;
}

export interface ShadowReport {
  from: IsoDate;
  to: IsoDate;
  counts: Record<string, number>;
  rows: ShadowReportRow[];
  manualWithoutTransfer: Array<{ receiptId: Guid; number: string; receivedOn: IsoDate; amount: number; studentName: string }>;
  agrees: boolean;
}

export type BankTransferStatus = "Received" | "Booked" | "NeedsReview" | "Held" | "Failed" | "Ignored";
export type BankTransferFilter = "Queue" | BankTransferStatus | "All";

export interface TransferSuggestion {
  studentId: Guid;
  studentCode: string;
  studentName: string;
  reason: string;
}

export interface BankTransfer {
  id: Guid;
  transactedAtUtc: string;
  amount: number;
  content: string;
  referenceCode: string | null;
  bankCode: string;
  accountNumber: string;
  virtualAccount: string | null;
  status: BankTransferStatus;
  reviewReason: string | null;
  ignoreReason: string | null;
  studentId: Guid | null;
  studentCode: string | null;
  studentName: string | null;
  receiptId: Guid | null;
  receiptNumber: string | null;
  duplicateOfId: Guid | null;
  lastError: string | null;
  suggestions: TransferSuggestion[];
  version: number;
}

export interface TuitionPage<T> {
  page: number;
  pageSize: number;
  totalCount: number;
  items: T[];
}

export interface MissedSession {
  sessionId: Guid;
  startUtc: IsoDateTime;
  kind: MissedKind;
  reason: string | null;
  hasMakeup: boolean;
}

export interface TuitionCharge {
  id: Guid;
  classId: Guid;
  classCode: string;
  className: string;
  studentId: Guid;
  studentCode: string;
  studentName: string;
  cycleNumber: number;
  periodStart: IsoDate;
  periodEnd: IsoDate;
  monthlyFee: number;
  listAmount: number;
  discountAmount: number;
  amount: number;
  paid: number;
  remaining: number;
  dueDate: IsoDate;
  status: ChargeStatus;
  joinSessions: number | null;
  periodSessions: number | null;
  endedOn: IsoDate | null;
  endedSessionsAttended: number | null;
  endedSessionsTotal: number | null;
  endedValue: number | null;
  waivedAmount: number;
  remindedAtUtc: IsoDateTime | null;
  missed: MissedSession[];
  billedSessions: number;
  perSessionAmount: number;
  adjustmentAmount: number;
  adjustmentSessions: number | null;
  adjustmentReason: string | null;
  adjustedAtUtc: IsoDateTime | null;
  adjustedByName: string | null;
  /** H20: paid and kept when the student left mid-cycle, before any credit given back. */
  keptOnLeaving: number;
  suggestedLeavingCredit: number;
  leavingCredit: number;
  leavingCreditReason?: string | null;
  leavingCreditAtUtc?: IsoDateTime | null;
  leavingCreditByName?: string | null;
}

export interface ReceiptLine {
  chargeId: Guid;
  classCode: string;
  className: string;
  cycleNumber: number;
  periodStart: IsoDate;
  periodEnd: IsoDate;
  amount: number;
}

export interface Receipt {
  id: Guid;
  number: number;
  numberText: string;
  studentId: Guid;
  studentCode: string;
  studentName: string;
  payerName: string | null;
  /** Manual, or Auto when the bank feed booked it. */
  source: ReceiptSource;
  /** The bank transfer it records; after a void the transfer is back in the queue. */
  bankTransactionId?: Guid | null;
  method: PaymentMethod;
  amount: number;
  allocated: number;
  credit: number;
  /** Set aside for refunds not paid out yet. */
  held: number;
  refunded: number;
  receivedOn: IsoDate;
  note: string | null;
  createdAtUtc: IsoDateTime;
  createdByName: string | null;
  voidedAtUtc: IsoDateTime | null;
  voidedByName: string | null;
  voidReason: string | null;
  lines: ReceiptLine[];
}

export interface TuitionDiscount {
  id: Guid;
  studentId: Guid;
  classId: Guid;
  className: string;
  kind: DiscountKind;
  value: number;
  fromDate: IsoDate;
  toDate: IsoDate | null;
  reason: string;
  createdAtUtc: IsoDateTime;
  createdByName: string | null;
  revokedAtUtc: IsoDateTime | null;
}

export interface StudentClassCycle {
  classId: Guid;
  classCode: string;
  className: string;
  active: boolean;
  currentPeriodStart: IsoDate | null;
  currentPeriodEnd: IsoDate | null;
  nextPeriodStart: IsoDate | null;
  /** Price of the running cycle, which lasts `termMonths` months. */
  monthlyFee: number | null;
  termMonths?: number | null;
}

export interface BankAccount {
  bankBin: string;
  accountNumber: string;
  accountName: string;
}

export interface PaymentIntent {
  id: Guid;
  studentId: Guid;
  code: string;
  amount: number;
  transferContent: string;
  /** EMVCo text the client draws as the QR code. */
  qrPayload: string;
  bank: BankAccount;
  /** Charges, or TopUp for money paid ahead. */
  purpose: "Charges" | "TopUp";
  chargeIds: Guid[];
  expiresAtUtc: IsoDateTime;
}

export type BalanceKind = "Opening" | "Deposit" | "Charge" | "ChargeBack" | "DepositVoid" | "MergeOut" | "MergeIn" | "RefundHold" | "RefundRelease" | "RefundPaid";
export type BalanceFilter = "All" | "Money" | "Tuition" | "Refunds";

/** One line of a student's balance history. Reason, actor and bank reference are only sent to the center. */
export interface BalanceLine {
  id: Guid;
  seq: number;
  atUtc: IsoDateTime;
  kind: BalanceKind;
  cause?: "Reduction" | "LeavingCredit" | "Discount" | "Rejoin" | "ReceiptVoided" | null;
  availableDelta: number;
  heldDelta: number;
  availableAfter: number;
  heldAfter: number;
  receiptId?: Guid | null;
  receiptNumber?: string | null;
  method?: PaymentMethod | null;
  source?: ReceiptSource | null;
  receivedOn?: IsoDate | null;
  bankReference?: string | null;
  className?: string | null;
  cycleNumber?: number | null;
  periodStart?: IsoDate | null;
  periodEnd?: IsoDate | null;
  refundId?: Guid | null;
  refundNumber?: string | null;
  reason?: string | null;
  actorName?: string | null;
}

export interface BalanceHistory extends TuitionPage<BalanceLine> {
  available: number;
  held: number;
}

export type RefundStatus = "Requested" | "Approved" | "Paid" | "Rejected" | "Withdrawn";
export type RefundFilter = "All" | "Requested" | "Approved" | "Done";

export interface Refund {
  id: Guid;
  numberText: string;
  studentId: Guid;
  studentCode: string;
  studentName: string;
  amount: number;
  method: PaymentMethod;
  status: RefundStatus;
  reason: string;
  bankBin?: string | null;
  accountLast4?: string | null;
  requestedByStudent: boolean;
  requestedByName?: string | null;
  createdAtUtc: IsoDateTime;
  approvedByName?: string | null;
  approvedAtUtc?: IsoDateTime | null;
  paidByName?: string | null;
  paidAtUtc?: IsoDateTime | null;
  paidOn?: IsoDate | null;
  paymentNote?: string | null;
  closedByName?: string | null;
  closedAtUtc?: IsoDateTime | null;
  closeReason?: string | null;
}

/** Owner only, while the refund is approved: the parent's full account and the QR code to send the money. */
export interface RefundTransfer {
  amount: number;
  bank: BankAccount;
  transferContent: string;
  qrPayload: string;
}

export interface StudentTuition {
  centerId: Guid;
  centerName: string;
  studentId: Guid;
  studentCode: string;
  studentName: string;
  parentName: string | null;
  parentPhone: string | null;
  hasAccount: boolean;
  owed: number;
  overdue: number;
  /** Balance that can pay tuition or be refunded. */
  credit: number;
  /** Balance set aside for refunds in progress. */
  held: number;
  transferContent: string;
  bank: BankAccount | null;
  /** Center view: SePay books transfers itself, so staff cannot record one by hand. */
  transfersAreAutomatic: boolean;
  classes: StudentClassCycle[];
  charges: TuitionCharge[];
  receipts: Receipt[];
  discounts: TuitionDiscount[];
}

export interface ClassFeeHistory {
  /** Price of one cycle, which lasts `termMonths` months. */
  monthlyFee: number;
  termMonths: number;
  effectiveFrom: IsoDate;
  createdAtUtc: IsoDateTime;
  createdByName: string | null;
}

export interface ClassFeeRow {
  classId: Guid;
  classCode: string;
  className: string;
  isArchived: boolean;
  currentFee: number | null;
  currentTermMonths?: number | null;
  nextFee: number | null;
  nextTermMonths?: number | null;
  nextFeeFrom: IsoDate | null;
  firstSessionDate: IsoDate | null;
  currentPeriodStart: IsoDate | null;
  currentPeriodEnd: IsoDate | null;
  activeStudents: number;
  currentCycleBilled: number;
  currentCyclePaid: number;
  /** The running cycle's fee can still be corrected (nothing of it collected yet). */
  canCorrectCurrentFee: boolean;
  /** Error code saying why it cannot. */
  correctionBlock?: string | null;
  history: ClassFeeHistory[];
}

/** What setting a class fee would do; nothing is saved. */
export interface ClassFeePreview {
  classId: Guid;
  className: string;
  monthlyFee: number;
  termMonths: number;
  currentFee?: number | null;
  currentTermMonths?: number | null;
  /** First day of the first cycle billed at this fee; absent before the class starts. */
  appliesFrom?: IsoDate | null;
  currentPeriodStart?: IsoDate | null;
  currentPeriodEnd?: IsoDate | null;
  /** Last session scheduled in the running cycle; mid-cycle joins are billed by the sessions scheduled. */
  lastSessionInPeriod?: IsoDate | null;
  nextFee?: number | null;
  nextTermMonths?: number | null;
  nextFeeFrom?: IsoDate | null;
  activeStudents: number;
  totalBefore: number;
  totalAfter: number;
  charges: ClassFeePreviewCharge[];
}

export interface ClassFeePreviewCharge {
  studentId: Guid;
  studentCode: string;
  studentName: string;
  /** Absent for a charge that does not exist yet. */
  amountBefore?: number | null;
  amount: number;
  discountAmount: number;
  joinSessions?: number | null;
  periodSessions?: number | null;
  dueDate: IsoDate;
  overdue: boolean;
}

export interface TuitionSummary {
  owed: number;
  overdue: number;
  overdueStudents: number;
  unpaidCharges: number;
  collectedThisMonth: number;
  credit: number;
  held: number;
  refundedThisMonth: number;
  classesWithoutFee: number;
  today: IsoDate;
}

export interface FinanceSettings {
  bankBin: string | null;
  bankAccountNumber: string | null;
  bankAccountName: string | null;
  dueDays: number;
  emailReminders: boolean;
  /** Cycle length offered when a class gets its first fee. */
  defaultTermMonths: number;
  version: number;
}

export interface MyTuition {
  centers: StudentTuition[];
}

// ---------------- Payroll (docs/LUONG-VA-CHIA-THU-NHAP.md) ----------------

/** RevenueShare = M1 (family: collected tuition shared by who taught); PerSession = M2 (sessions × rate). */
export type PayrollMode = "RevenueShare" | "PerSession";
export type PayrollMonthStatus = "Draft" | "Closed";

export interface PayrollConfigChange {
  id: Guid;
  previousEnabled: boolean;
  previousMode: PayrollMode;
  enabled: boolean;
  mode: PayrollMode;
  effectiveMonth: string;
  reason: string;
  actorName?: string | null;
  createdAtUtc: IsoDateTime;
}

export interface PayrollConfig {
  centerId: Guid;
  enabled: boolean;
  mode: PayrollMode;
  effectiveMonth?: string | null;
  enabledThisMonth: boolean;
  modeThisMonth: PayrollMode;
  currentMonth: string;
  latestClosedMonth?: string | null;
  version: number;
  history: PayrollConfigChange[];
}

export interface PayrollStatus {
  enabled: boolean;
  mode: PayrollMode;
  currentMonth: string;
  myTeacherId?: Guid | null;
  canSeeAll: boolean;
  canEdit: boolean;
  canCloseAndPay: boolean;
}

export interface PayrollMonthSummary {
  month: string;
  mode: PayrollMode;
  status: PayrollMonthStatus;
  teachers: number;
  sessions: number;
  net: number;
  paid: number;
  warnings: number;
  openDisputes: number;
}

export interface PayrollClassLine {
  classId: Guid;
  classCode: string;
  className: string;
  sessions: number;
  minutes: number;
  amount: number;
}

export interface PayrollSessionItem {
  sessionId: Guid;
  classId: Guid;
  classCode: string;
  className: string;
  startUtc: IsoDateTime;
  minutes: number;
  amount?: number | null;
  substitute: boolean;
}

export interface PayrollLine {
  teacherId: Guid;
  teacherCode: string;
  teacherName: string;
  sessions: number;
  minutes: number;
  base: number;
  adjustments: number;
  carried: number;
  net: number;
  paid: number;
  remaining: number;
  classes: PayrollClassLine[];
  items: PayrollSessionItem[];
  carriedFrom: Array<{ fromMonth: string; amount: number }>;
}

export interface PayrollPool {
  collected: number;
  prepaid: number;
  /** Collected that month and given back to parents since. */
  refunded: number;
  unassigned: number;
  expenses: number;
  distributable: number;
  unassignedItems: Array<{ classId: Guid; classCode: string; className: string; periodStart: IsoDate; periodEnd: IsoDate; amount: number }>;
}

export interface PayrollAdjustment {
  id: Guid;
  teacherId: Guid;
  teacherName: string;
  amount: number;
  reason: string;
  createdByName?: string | null;
  createdAtUtc: IsoDateTime;
  voidedAtUtc?: IsoDateTime | null;
  voidReason?: string | null;
}

export interface SharedExpense {
  id: Guid;
  spentOn: IsoDate;
  category: string;
  amount: number;
  note: string;
  createdByName?: string | null;
  voidedAtUtc?: IsoDateTime | null;
  voidReason?: string | null;
}

export interface PayrollPayout {
  id: Guid;
  numberText: string;
  month: string;
  teacherId: Guid;
  teacherName: string;
  amount: number;
  method: PaymentMethod;
  paidOn: IsoDate;
  note?: string | null;
  advance: boolean;
  createdByName?: string | null;
  createdAtUtc: IsoDateTime;
  voidedAtUtc?: IsoDateTime | null;
  voidReason?: string | null;
}

export interface PayrollDispute {
  id: Guid;
  teacherId: Guid;
  teacherName: string;
  message: string;
  createdAtUtc: IsoDateTime;
  resolvedAtUtc?: IsoDateTime | null;
  resolvedByName?: string | null;
  resolution?: string | null;
}

export interface PayrollMonth {
  month: string;
  mode: PayrollMode;
  status: PayrollMonthStatus;
  closedAtUtc?: IsoDateTime | null;
  closedByName?: string | null;
  closeBlockers: string[];
  canReopen: boolean;
  pool?: PayrollPool | null;
  lines: PayrollLine[];
  adjustments: PayrollAdjustment[];
  expenses: SharedExpense[];
  payouts: PayrollPayout[];
  disputes: PayrollDispute[];
  unsubmitted: Array<{ sessionId: Guid; classCode: string; className: string; startUtc: IsoDateTime; teacherName: string }>;
  missingRates: PayrollSessionItem[];
  events: Array<{ kind: "Closed" | "Reopened"; reason?: string | null; actorName?: string | null; createdAtUtc: IsoDateTime }>;
}

export interface PayRate {
  id: Guid;
  teacherId: Guid;
  teacherName: string;
  classId?: Guid | null;
  classCode?: string | null;
  className?: string | null;
  amount: number;
  effectiveFrom: IsoDate;
  createdByName?: string | null;
  createdAtUtc: IsoDateTime;
  voidedAtUtc?: IsoDateTime | null;
  voidReason?: string | null;
}

export interface MyEarningsMonth {
  month: string;
  status: PayrollMonthStatus;
  sessions: number;
  minutes: number;
  net: number;
  paid: number;
  remaining: number;
}

export interface MyEarningsCenter {
  centerId: Guid;
  centerName: string;
  mode: PayrollMode;
  teacherIds: Guid[];
  yearNet: number;
  yearPaid: number;
  yearSessions: number;
  yearMinutes: number;
  months: MyEarningsMonth[];
}

export interface MyEarnings {
  year: number;
  yearNet: number;
  yearPaid: number;
  yearSessions: number;
  yearMinutes: number;
  months: MyEarningsMonth[];
  centers: MyEarningsCenter[];
}

// ───────── Platform email (outbox status, test send) ─────────

export type OutboxEmailStatus = "Pending" | "Retrying" | "Sent" | "Skipped" | "Failed";

export interface OutboxEmail {
  id: Guid;
  recipient: string;
  subject: string;
  status: OutboxEmailStatus;
  attempts: number;
  lastError?: string | null;
  createdAtUtc: IsoDateTime;
  processedAtUtc?: IsoDateTime | null;
  nextAttemptAtUtc?: IsoDateTime | null;
}

export interface EmailOverview {
  pending: number;
  retrying: number;
  failed: number;
  sentLast24Hours: number;
  maximumAttempts: number;
  recent: OutboxEmail[];
}

export interface PayrollCenterConfigSummary {
  centerId: Guid;
  centerName: string;
  centerStatus: string;
  enabledThisMonth: boolean;
  modeThisMonth: PayrollMode;
  nextMonth?: string | null;
  nextEnabled?: boolean | null;
  nextMode?: PayrollMode | null;
  latestClosedMonth?: string | null;
  lastChangedAtUtc?: IsoDateTime | null;
  lastChangedBy?: string | null;
}

export interface PayrollConfigOverview {
  currentMonth: string;
  centers: PayrollCenterConfigSummary[];
}

// Center applications ("xin dùng hệ thống"): docs/KE-HOACH-KIEN-TRUC-VA-VAN-HANH.md, mục 5.
export type CenterApplicationStatus = "EmailPending" | "Submitted" | "Approved" | "Rejected" | "Expired";
export type CenterApplicationScale = "Under30" | "From30To100" | "From100To300" | "Over300";

export interface SubmitCenterApplicationRequest {
  centerName: string;
  province: string;
  contactName: string;
  email: string;
  phone: string;
  scale: CenterApplicationScale;
  note?: string | null;
  captchaToken?: string | null;
}

/** What the applicant sees through the private status link. */
export interface CenterApplicationStatusView {
  centerName: string;
  status: CenterApplicationStatus;
  createdAtUtc: string;
  emailConfirmedAtUtc?: string | null;
  reviewedAtUtc?: string | null;
  rejectionReason?: string | null;
  /** Only in the first answer to the confirm link. */
  statusToken?: string | null;
}

export interface CenterApplication {
  id: string;
  centerName: string;
  province: string;
  contactName: string;
  email: string;
  phone: string;
  scale: CenterApplicationScale;
  note?: string | null;
  status: CenterApplicationStatus;
  createdAtUtc: string;
  expiresAtUtc: string;
  emailConfirmedAtUtc?: string | null;
  reviewedAtUtc?: string | null;
  reviewedByUserId?: string | null;
  reviewedByName?: string | null;
  reviewNote?: string | null;
  centerId?: string | null;
}

export interface CenterApplicationCounts {
  emailPending: number;
  submitted: number;
  approved: number;
  rejected: number;
  expired: number;
}

export interface ApproveCenterApplicationRequest {
  legalName: string;
  displayName?: string | null;
  taxCode: string;
  businessRegistrationNumber?: string | null;
  address: string;
  contactPhone?: string | null;
}

export interface ApproveCenterApplicationResult {
  application: CenterApplication;
  centerId: string;
  invitationSent: boolean;
  invitationExpiresAtUtc?: string | null;
  invitationProblemCode?: string | null;
  invitationProblem?: string | null;
}

/** Sent with 409 student_possible_duplicate: existing profiles with the same name or parent phone. */
export interface SimilarStudent {
  id: Guid;
  code: string;
  fullName: string;
  parentName: string | null;
  parentPhone: string | null;
  hasAccount: boolean;
  isActive: boolean;
  samePhone: boolean;
  classNames: string[];
}

/** Sent with 422 class_invite_use_activation_link: whom to ask for the activation link. */
export interface ActivationHelp {
  centerName: string;
  contactPhone: string | null;
  className: string;
}
