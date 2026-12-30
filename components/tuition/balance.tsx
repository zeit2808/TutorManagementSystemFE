"use client";

import { useState, type ReactNode } from "react";
import { Download, History, PiggyBank, Undo2 } from "lucide-react";
import { financeApi, type BalanceFilter, type BalanceLine, type PaymentIntent, type Refund, type StudentTuition } from "@/lib/api";
import { useAction, useResource } from "@/lib/hooks/use-resource";
import { formatDateTime, formatIsoDate, formatMoney, formatPeriod, newUuid } from "@/lib/format";
import { paymentMethodLabels, refundStatus } from "@/lib/labels";
import { BANKS, bankName } from "@/lib/banks";
import { QrCard } from "@/components/center/payment-qr";
import { Badge, Button, Dialog, EmptyState, ErrorNotice, Field, Notice, Pagination, Panel, Segmented, SkeletonRows } from "@/components/ui/primitives";
import { ConfirmDialog } from "@/components/ui/reason-dialog";

const MIN_TOP_UP = 10_000;
const MAX_TOP_UP = 20_000_000;
const MIN_REFUND = 10_000;

const causeLabels: Record<string, string> = {
  Reduction: "trung tâm giảm học phí buổi nghỉ",
  LeavingCredit: "nghỉ giữa kỳ, chuyển thành số dư",
  Discount: "được thêm miễn giảm",
  Rejoin: "vào lớp lại, tính lại kỳ",
  ReceiptVoided: "biên lai bị huỷ",
};

/** What a line of the history says, in words a parent understands. */
export function describeLine(line: BalanceLine) {
  const cycle = line.className ? `${line.className} kỳ ${line.cycleNumber}` : "học phí";
  switch (line.kind) {
    case "Opening": return "Số dư đã có trước khi bắt đầu ghi lịch sử";
    case "Deposit": return `Nộp tiền · ${paymentMethodLabels[line.method ?? ""] ?? "biên lai"}`;
    case "Charge": return `Trừ học phí ${cycle}`;
    case "ChargeBack": return `Trả lại từ ${cycle}${line.cause ? `: ${causeLabels[line.cause] ?? line.cause}` : ""}`;
    case "DepositVoid": return "Huỷ biên lai";
    case "MergeOut": return "Chuyển sang hồ sơ được giữ lại khi gộp";
    case "MergeIn": return "Nhận từ hồ sơ đã gộp";
    case "RefundHold": return "Giữ lại để hoàn tiền";
    case "RefundRelease": return "Không hoàn nữa, trả về số dư";
    case "RefundPaid": return "Đã hoàn tiền";
    default: return line.kind;
  }
}

function signed(value: number) {
  return value > 0 ? `+${formatMoney(value)}` : value < 0 ? `−${formatMoney(-value)}` : formatMoney(0);
}

/**
 * The "Số dư học phí" of one student: pay ahead, ask for money back, and every movement. Used by the center (with
 * `centerId`: names, reasons, bank references, CSV) and by the student; both read the same lines.
 */
export function BalancePanel({ account, centerId, onChanged }: { account: StudentTuition; centerId?: string; onChanged: () => void }) {
  const [topUpOpen, setTopUpOpen] = useState(false);
  const [refundOpen, setRefundOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  // Loaded after the account, which bills new cycles first; any change of money reloads both lists.
  const stamp = `${account.credit}-${account.held}-${account.owed}-${account.receipts.length}`;
  const refunds = useResource(
    () => centerId ? financeApi.refunds(centerId, { studentId: account.studentId, pageSize: 10 }) : financeApi.myRefunds(account.studentId, { pageSize: 10 }),
    [centerId, account.studentId, stamp],
  );
  const changed = (message: string) => { setNotice(message); void refunds.reload(); onChanged(); };
  return (
    <Panel
      title="Số dư học phí"
      description={`Dùng được ${formatMoney(account.credit)}${account.held > 0 ? ` · đang giữ để hoàn ${formatMoney(account.held)}` : ""}. Số dư tự trừ vào kỳ mới.`}
      actions={
        <>
          {account.bank && <Button size="sm" icon={<PiggyBank aria-hidden="true" />} onClick={() => setTopUpOpen(true)}>Nạp trước</Button>}
          <Button size="sm" variant="ghost" icon={<Undo2 aria-hidden="true" />} disabled={account.credit <= 0} title={account.credit <= 0 ? "Chưa có số dư để hoàn" : undefined} onClick={() => setRefundOpen(true)}>Xin hoàn</Button>
        </>
      }
      flush
    >
      {notice && <Notice tone="success" onDismiss={() => setNotice(null)}>{notice}</Notice>}
      <ErrorNotice error={refunds.error} onReload={() => void refunds.reload()} />
      {refunds.data && refunds.data.items.length > 0 && <RefundList items={refunds.data.items} studentId={account.studentId} own={!centerId} onChanged={changed} />}
      <HistoryTable account={account} centerId={centerId} stamp={stamp} />
      {topUpOpen && <TopUpDialog account={account} centerId={centerId} onClose={() => { setTopUpOpen(false); onChanged(); }} />}
      {refundOpen && (
        <RefundDialog account={account} centerId={centerId} onClose={() => setRefundOpen(false)}
          onDone={(refund) => { setRefundOpen(false); changed(`Đã gửi yêu cầu hoàn ${formatMoney(refund.amount)} (${refund.numberText}). Số tiền được giữ lại cho đến khi chủ trung tâm duyệt.`); }} />
      )}
    </Panel>
  );
}

function RefundList({ items, studentId, own, onChanged }: { items: Refund[]; studentId: string; own: boolean; onChanged: (message: string) => void }) {
  const [withdrawing, setWithdrawing] = useState<Refund | null>(null);
  return (
    <div className="panel-body">
      <p className="field-label">Yêu cầu hoàn tiền</p>
      <ul className="plain-list">
        {items.map((item) => {
          const state = refundStatus[item.status];
          return (
            <li key={item.id} className="discount-row">
              <span>
                <strong>{formatMoney(item.amount)}</strong> · {item.numberText} · {item.method === "Cash" ? "tiền mặt" : `${bankName(item.bankBin)} ****${item.accountLast4}`} · {formatDateTime(item.createdAtUtc)}
                {item.status === "Paid" && <span className="cell-note"> — hoàn ngày {formatIsoDate(item.paidOn)}</span>}
                {item.closeReason && <span className="cell-note"> — {item.closeReason}</span>}
              </span>
              <span className="refund-state">
                <Badge tone={state?.tone ?? "neutral"}>{state?.label ?? item.status}</Badge>
                {own && item.status === "Requested" && <Button size="sm" variant="ghost" onClick={() => setWithdrawing(item)}>Rút lại</Button>}
              </span>
            </li>
          );
        })}
      </ul>
      <ConfirmDialog
        open={Boolean(withdrawing)}
        title={`Rút lại yêu cầu ${withdrawing?.numberText ?? ""}?`}
        confirmLabel="Rút lại"
        onClose={() => setWithdrawing(null)}
        onConfirm={async () => {
          if (!withdrawing) return;
          await financeApi.withdrawMyRefund(studentId, withdrawing.id);
          onChanged("Đã rút lại yêu cầu. Tiền đã trở về số dư.");
        }}
      >
        {withdrawing && <>{formatMoney(withdrawing.amount)} trở về số dư học phí. Nếu đang còn nợ, tiền sẽ trừ vào khoản nợ trước.</>}
      </ConfirmDialog>
    </div>
  );
}

const PAGE_SIZE = 10;

function HistoryTable({ account, centerId, stamp }: { account: StudentTuition; centerId?: string; stamp: string }) {
  const [kind, setKind] = useState<BalanceFilter>("All");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const action = useAction();
  const query = { kind, from: from || undefined, to: to || undefined };
  const load = (at: number, pageSize: number) => centerId
    ? financeApi.balance(centerId, account.studentId, { ...query, page: at, pageSize })
    : financeApi.myBalance(account.studentId, { ...query, page: at, pageSize });
  const history = useResource(() => load(page, PAGE_SIZE), [centerId, account.studentId, kind, from, to, page, stamp]);
  const data = history.data;

  async function exportCsv() {
    await action.run(async () => {
      const lines: BalanceLine[] = [];
      for (let at = 1; ; at++) {
        const next = await load(at, 100);
        lines.push(...next.items);
        if (next.items.length === 0 || lines.length >= next.totalCount) break;
      }
      download(`so-du-${account.studentCode}.csv`, toCsv(lines));
    });
  }

  return (
    <>
      <div className="toolbar">
        <Segmented label="Loại giao dịch" value={kind} onChange={(value) => { setKind(value); setPage(1); }} options={[
          { value: "All", label: "Tất cả" }, { value: "Money", label: "Nộp tiền" }, { value: "Tuition", label: "Trừ học phí" }, { value: "Refunds", label: "Hoàn tiền" },
        ]} />
        <label className="select-inline"><span>Từ</span><input type="date" value={from} max={to || undefined} onChange={(event) => { setFrom(event.target.value); setPage(1); }} /></label>
        <label className="select-inline"><span>Đến</span><input type="date" value={to} min={from || undefined} onChange={(event) => { setTo(event.target.value); setPage(1); }} /></label>
        {centerId && <Button size="sm" variant="ghost" icon={<Download aria-hidden="true" />} pending={action.pending} status={action.status} disabled={!data || data.totalCount === 0} onClick={() => void exportCsv()}>Xuất CSV</Button>}
      </div>
      <ErrorNotice error={history.error ?? action.error} onReload={() => void history.reload()} />
      {!data ? <SkeletonRows rows={4} columns={4} /> : data.items.length === 0 ? (
        <EmptyState icon={<History aria-hidden="true" />} title="Chưa có giao dịch">Mỗi lần nộp tiền, trừ học phí hay hoàn tiền sẽ có một dòng ở đây.</EmptyState>
      ) : (
        <>
          <div className="table-wrap">
            <table className="table tuition-table balance-table">
              <thead><tr><th>Thời gian</th><th>Giao dịch</th><th className="num">Số tiền</th><th className="num">Số dư sau đó</th>{centerId && <th>Người thực hiện</th>}</tr></thead>
              <tbody>
                {data.items.map((line) => (
                  <tr key={line.id}>
                    <td className="col-muted">{formatDateTime(line.atUtc)}</td>
                    <td><strong>{describeLine(line)}</strong><LineNotes line={line} /></td>
                    <td className="num"><strong className={line.availableDelta > 0 ? "amount-in" : undefined}>{signed(line.kind === "RefundPaid" ? line.heldDelta : line.availableDelta)}</strong>{line.kind === "RefundPaid" && <p className="cell-note">từ tiền đang giữ</p>}</td>
                    <td className="num">{formatMoney(line.availableAfter)}{line.heldAfter > 0 && <p className="cell-note">đang giữ {formatMoney(line.heldAfter)}</p>}</td>
                    {centerId && <td className="col-muted">{line.actorName ?? (automatic(line) ? "Tự động" : "—")}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={data.page} pageSize={data.pageSize} total={data.totalCount} onChange={setPage} />
        </>
      )}
    </>
  );
}

/** Lines nobody typed in: the balance paying a cycle, a merge followed. */
function automatic(line: BalanceLine) {
  return ["Charge", "MergeIn", "MergeOut", "Opening"].includes(line.kind) || line.cause === "Rejoin";
}

function LineNotes({ line }: { line: BalanceLine }) {
  const notes: ReactNode[] = [];
  if (line.periodStart && line.periodEnd) notes.push(formatPeriod(line.periodStart, line.periodEnd));
  if (line.receiptNumber) notes.push(`Biên lai ${line.receiptNumber}`);
  if (line.refundNumber) notes.push(`Yêu cầu ${line.refundNumber}`);
  if (line.kind === "Deposit") notes.push(line.source === "Auto" ? "đã đối chiếu ngân hàng" : "ghi tay");
  if (line.kind === "RefundPaid") notes.push("chưa đối chiếu ngân hàng");
  if (line.bankReference) notes.push(`Mã GD ${line.bankReference}`);
  return (
    <>
      {notes.length > 0 && <p className="cell-note">{notes.join(" · ")}</p>}
      {line.reason && <p className="cell-note">Lý do: {line.reason}</p>}
    </>
  );
}

function toCsv(lines: BalanceLine[]) {
  const header = ["Số thứ tự", "Thời gian", "Giao dịch", "Lớp", "Kỳ", "Biên lai", "Yêu cầu hoàn", "Mã GD ngân hàng", "Thay đổi số dư", "Thay đổi tiền giữ", "Số dư sau", "Tiền giữ sau", "Lý do", "Người thực hiện"];
  const rows = lines.map((x) => [x.seq, formatDateTime(x.atUtc), describeLine(x), x.className, x.cycleNumber, x.receiptNumber, x.refundNumber, x.bankReference,
    x.availableDelta, x.heldDelta, x.availableAfter, x.heldAfter, x.reason, x.actorName ?? (automatic(x) ? "Tự động" : "")]);
  return [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
}

function csvCell(value: string | number | null | undefined) {
  if (typeof value === "number") return String(value);
  // A text starting with one of these would run as a formula in Excel.
  const text = /^[=+\-@\t\r]/.test(value ?? "") ? `'${value}` : value ?? "";
  return `"${text.replaceAll('"', '""')}"`;
}

function download(name: string, text: string) {
  // The mark at the start makes Excel read the Vietnamese letters correctly.
  const url = URL.createObjectURL(new Blob(["\uFEFF", text], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function TopUpDialog({ account, centerId, onClose }: { account: StudentTuition; centerId?: string; onClose: () => void }) {
  const [amount, setAmount] = useState(500_000);
  const [intent, setIntent] = useState<PaymentIntent | null>(null);
  const action = useAction();
  const invalid = amount < MIN_TOP_UP || amount > MAX_TOP_UP || amount % 1000 !== 0;
  const toDebt = Math.min(amount, account.owed);

  async function create() {
    if (invalid) return;
    const made = await action.run(() => centerId ? financeApi.createTopUp(centerId, account.studentId, amount) : financeApi.createMyTopUp(account.studentId, amount));
    if (made) setIntent(made);
  }

  return (
    <Dialog open size="sm" title="Nạp trước vào số dư học phí" onClose={onClose} onSubmit={intent ? undefined : () => void create()}
      footer={intent ? <Button onClick={onClose}>Đóng</Button>
        : <><Button onClick={onClose} disabled={action.pending}>Hủy</Button><Button type="submit" variant="primary" disabled={invalid} pending={action.pending} status={action.status}>Tạo mã QR</Button></>}>
      {intent ? (
        <QrCard intent={intent} note="Trung tâm ghi nhận đúng số tiền thực nhận. Lịch sử giao dịch sẽ có dòng mới khi tiền vào." />
      ) : (
        <>
          <Field label="Số tiền muốn nạp (đ)" required error={invalid ? "Từ 10.000đ đến 20.000.000đ, bội của 1.000đ." : null} hint={formatMoney(amount)}>
            {(id, describedBy) => <input id={id} type="number" min={MIN_TOP_UP} max={MAX_TOP_UP} step={1000} value={amount} aria-describedby={describedBy} onChange={(event) => setAmount(Number(event.target.value) || 0)} />}
          </Field>
          {account.owed > 0 && !invalid && (
            <Notice tone="warning" title={`Đang còn nợ ${formatMoney(account.owed)}`}>
              Tiền nạp trả khoản nợ trước: {formatMoney(toDebt)} vào học phí{amount > toDebt ? `, còn ${formatMoney(amount - toDebt)} vào số dư` : ", không còn dư"}.
            </Notice>
          )}
        </>
      )}
      <ErrorNotice error={action.error} onDismiss={action.clearError} />
    </Dialog>
  );
}

function RefundDialog({ account, centerId, onClose, onDone }: { account: StudentTuition; centerId?: string; onClose: () => void; onDone: (refund: Refund) => void }) {
  const [amount, setAmount] = useState(account.credit);
  const [method, setMethod] = useState<"Cash" | "BankTransfer">("BankTransfer");
  const [bankBin, setBankBin] = useState("");
  const [number, setNumber] = useState("");
  const [name, setName] = useState("");
  const [reason, setReason] = useState("");
  const [requestId] = useState(newUuid);
  const [touched, setTouched] = useState(false);
  const action = useAction();
  const errors = {
    amount: amount <= 0 || amount > account.credit ? `Tối đa ${formatMoney(account.credit)}.` : amount < MIN_REFUND && amount !== account.credit ? "Ít nhất 10.000đ, hoặc toàn bộ số dư." : null,
    bank: method === "BankTransfer" && !bankBin ? "Chọn ngân hàng." : null,
    number: method === "BankTransfer" && !/^[A-Za-z0-9]{4,20}$/.test(number.trim()) ? "4–20 chữ số hoặc chữ cái, không dấu cách." : null,
    name: method === "BankTransfer" && name.trim().length < 2 ? "Nhập tên chủ tài khoản." : null,
    reason: reason.trim().length < 3 ? "Ghi lý do (ít nhất 3 ký tự)." : null,
  };

  async function submit() {
    setTouched(true);
    if (Object.values(errors).some(Boolean)) return;
    const input = { amount, method, reason: reason.trim(), requestId, ...(method === "BankTransfer" ? { bankBin, accountNumber: number.trim(), accountName: name.trim() } : {}) };
    const refund = await action.run(() => centerId ? financeApi.requestRefund(centerId, account.studentId, input) : financeApi.requestMyRefund(account.studentId, input));
    if (refund) onDone(refund);
  }

  return (
    <Dialog open size="md" title={`Xin hoàn tiền · ${account.studentName}`} onClose={onClose} onSubmit={() => void submit()}
      description="Số tiền được giữ lại ngay, kỳ mới không trừ vào phần này. Chủ trung tâm duyệt rồi mới chuyển trả."
      footer={<><Button onClick={onClose} disabled={action.pending}>Hủy</Button><Button type="submit" variant="primary" pending={action.pending} status={action.status}>Gửi yêu cầu</Button></>}>
      <div className="form-grid">
        <Field label="Số tiền (đ)" required error={touched ? errors.amount : null} hint={`Số dư dùng được: ${formatMoney(account.credit)}`}>
          {(id, describedBy) => <input id={id} type="number" min={1} max={account.credit} value={amount} aria-describedby={describedBy} onChange={(event) => setAmount(Number(event.target.value) || 0)} />}
        </Field>
        <div className="field">
          <span className="field-label">Nhận bằng</span>
          <Segmented label="Nhận bằng" value={method} onChange={setMethod} options={[{ value: "BankTransfer", label: "Chuyển khoản" }, { value: "Cash", label: "Tiền mặt" }]} />
        </div>
        {method === "BankTransfer" && (
          <>
            <Field label="Ngân hàng nhận" required error={touched ? errors.bank : null}>
              {(id, describedBy) => (
                <select id={id} value={bankBin} aria-describedby={describedBy} onChange={(event) => setBankBin(event.target.value)}>
                  <option value="">Chọn ngân hàng</option>
                  {BANKS.map((bank) => <option key={bank.bin} value={bank.bin}>{bank.name}</option>)}
                </select>
              )}
            </Field>
            <Field label="Số tài khoản" required error={touched ? errors.number : null}>
              {(id, describedBy) => <input id={id} value={number} maxLength={20} autoComplete="off" aria-describedby={describedBy} onChange={(event) => setNumber(event.target.value)} />}
            </Field>
            <Field label="Tên chủ tài khoản" required className="field-wide" error={touched ? errors.name : null} hint="Số tài khoản được mã hoá; chỉ chủ trung tâm xem được đầy đủ khi chuyển tiền.">
              {(id, describedBy) => <input id={id} value={name} maxLength={100} autoComplete="off" aria-describedby={describedBy} onChange={(event) => setName(event.target.value)} />}
            </Field>
          </>
        )}
        <Field label="Lý do" required className="field-wide" error={touched ? errors.reason : null}>
          {(id, describedBy) => <input id={id} value={reason} maxLength={300} aria-describedby={describedBy} placeholder="Ví dụ: Con chuyển trường" onChange={(event) => setReason(event.target.value)} />}
        </Field>
      </div>
      <ErrorNotice error={action.error} onDismiss={action.clearError} />
    </Dialog>
  );
}
