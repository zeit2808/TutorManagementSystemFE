"use client";

import { useState } from "react";
import Link from "next/link";
import { RefreshCcw, Undo2 } from "lucide-react";
import { financeApi, type Refund, type RefundFilter } from "@/lib/api";
import { useAction, useResource } from "@/lib/hooks/use-resource";
import { formatDateTime, formatIsoDate, formatMoney, todayIso } from "@/lib/format";
import { refundStatus } from "@/lib/labels";
import { bankName } from "@/lib/banks";
import { Badge, Button, Dialog, EmptyState, ErrorNotice, Field, Notice, Pagination, Panel, Segmented, SkeletonRows } from "@/components/ui/primitives";
import { ConfirmDialog, ReasonDialog } from "@/components/ui/reason-dialog";
import { useCenter } from "./center-frame";
import { QrCard } from "./payment-qr";

type Step = { refund: Refund; action: "approve" | "reject" | "withdraw" | "pay" };

/** S4: refunds of the whole center. Anyone who sees tuition can follow and take back; only the owner decides and pays. */
export function RefundsTab({ onChanged }: { onChanged: () => void }) {
  const { centerId, isOwner } = useCenter();
  const [status, setStatus] = useState<RefundFilter>("Requested");
  const [page, setPage] = useState(1);
  const [step, setStep] = useState<Step | null>(null);
  const list = useResource(() => financeApi.refunds(centerId, { status, page, pageSize: 25 }), [centerId, status, page]);
  const data = list.data;
  const done = () => { setStep(null); void list.reload(); onChanged(); };
  return (
    <Panel flush>
      <div className="toolbar">
        <Segmented label="Trạng thái" value={status} onChange={(value) => { setStatus(value); setPage(1); }} options={[
          { value: "Requested", label: "Chờ duyệt" }, { value: "Approved", label: "Chờ chuyển tiền" }, { value: "Done", label: "Đã xong" }, { value: "All", label: "Tất cả" },
        ]} />
        <Button size="sm" variant="ghost" icon={<RefreshCcw aria-hidden="true" />} onClick={() => void list.reload()} pending={list.loading && Boolean(data)}>Làm mới</Button>
      </div>
      {!isOwner && <Notice tone="info">Chỉ chủ trung tâm được duyệt và xác nhận hoàn tiền. Bạn vẫn rút lại được yêu cầu chưa duyệt.</Notice>}
      <ErrorNotice error={list.error} onReload={() => void list.reload()} />
      {!data ? <SkeletonRows rows={4} columns={4} /> : data.items.length === 0 ? (
        <EmptyState icon={<Undo2 aria-hidden="true" />} title="Không có yêu cầu hoàn tiền">Tạo yêu cầu ở trang học phí của học sinh, mục Số dư học phí → Xin hoàn.</EmptyState>
      ) : (
        <>
          <div className="table-wrap">
            <table className="table tuition-table refund-table">
              <thead><tr><th>Yêu cầu</th><th>Học sinh</th><th className="num">Số tiền</th><th>Trạng thái</th><th className="col-actions"><span className="sr-only">Thao tác</span></th></tr></thead>
              <tbody>
                {data.items.map((item) => (
                  <tr key={item.id}>
                    <td><code className="code">{item.numberText}</code><p className="cell-note">{formatDateTime(item.createdAtUtc)} · {item.requestedByStudent ? "học sinh gửi" : item.requestedByName ?? "trung tâm lập"}</p></td>
                    <td><Link className="row-link" href={`/centers/${centerId}/tuition/students/${item.studentId}`}>{item.studentName}</Link><p className="cell-note">{item.reason}</p></td>
                    <td className="num"><strong>{formatMoney(item.amount)}</strong><p className="cell-note">{item.method === "Cash" ? "Tiền mặt" : `${bankName(item.bankBin)} ****${item.accountLast4}`}</p></td>
                    <td><Badge tone={refundStatus[item.status]?.tone ?? "neutral"}>{refundStatus[item.status]?.label ?? item.status}</Badge><RefundNotes refund={item} /></td>
                    <td className="col-actions">
                      {isOwner && item.status === "Requested" && (
                        <>
                          <Button size="sm" variant="primary" onClick={() => setStep({ refund: item, action: "approve" })}>Duyệt</Button>
                          <Button size="sm" variant="ghost" onClick={() => setStep({ refund: item, action: "reject" })}>Từ chối</Button>
                        </>
                      )}
                      {isOwner && item.status === "Approved" && <Button size="sm" variant="primary" onClick={() => setStep({ refund: item, action: "pay" })}>Trả tiền</Button>}
                      {(item.status === "Requested" ? !isOwner : isOwner && item.status === "Approved") && <Button size="sm" variant="ghost" onClick={() => setStep({ refund: item, action: "withdraw" })}>Rút lại</Button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={data.page} pageSize={data.pageSize} total={data.totalCount} onChange={setPage} />
        </>
      )}
      {step?.action === "approve" && (
        <ConfirmDialog open title={`Duyệt hoàn ${formatMoney(step.refund.amount)}?`} confirmLabel="Duyệt" askPassword onClose={() => setStep(null)}
          onConfirm={async (password) => { await financeApi.approveRefund(centerId, step.refund.id, password); done(); }}>
          Hoàn cho {step.refund.studentName}. Lý do: {step.refund.reason}. Duyệt xong bạn chuyển tiền rồi quay lại xác nhận; hệ thống không tự chuyển tiền.
        </ConfirmDialog>
      )}
      {step?.action === "reject" && (
        <ReasonDialog open title={`Từ chối yêu cầu ${step.refund.numberText}?`} description="Số tiền trở về số dư học phí. Học sinh nhận email kèm lý do này." confirmLabel="Từ chối" variant="danger"
          minLength={3} maxLength={300} onClose={() => setStep(null)}
          onConfirm={async (reason) => { await financeApi.rejectRefund(centerId, step.refund.id, reason); done(); }} />
      )}
      {step?.action === "withdraw" && <WithdrawDialog refund={step.refund} onClose={() => setStep(null)} onDone={done} />}
      {step?.action === "pay" && <PayDialog refund={step.refund} onClose={() => setStep(null)} onDone={done} />}
    </Panel>
  );
}

function RefundNotes({ refund }: { refund: Refund }) {
  if (refund.status === "Paid") return <p className="cell-note">Ngày {formatIsoDate(refund.paidOn)}{refund.paidByName && ` · ${refund.paidByName}`} · {refund.method === "Cash" ? "tiền mặt" : "chưa đối chiếu ngân hàng"}{refund.paymentNote && ` · ${refund.paymentNote}`}</p>;
  if (refund.closeReason) return <p className="cell-note">{refund.closeReason}{refund.closedByName && ` · ${refund.closedByName}`}</p>;
  if (refund.status === "Approved") return <p className="cell-note">Duyệt {formatDateTime(refund.approvedAtUtc)}. Chưa trả thì chủ trung tâm được email nhắc sau 2 ngày.</p>;
  return null;
}

function WithdrawDialog({ refund, onClose, onDone }: { refund: Refund; onClose: () => void; onDone: () => void }) {
  const { centerId } = useCenter();
  const approved = refund.status === "Approved";
  const [checked, setChecked] = useState(false);
  return (
    <ReasonDialog open title={`Rút lại yêu cầu ${refund.numberText}?`} description={`${formatMoney(refund.amount)} trở về số dư học phí của ${refund.studentName}.`} confirmLabel="Rút lại" variant="danger"
      minLength={3} maxLength={300} onClose={onClose}
      onConfirm={async (reason) => { await financeApi.withdrawRefund(centerId, refund.id, { reason, confirmNotTransferred: checked }); onDone(); }}>
      {approved && (
        <Notice tone="warning" title="Yêu cầu này đã được duyệt">
          <label className="choice-inline"><input type="checkbox" checked={checked} onChange={(event) => setChecked(event.target.checked)} />Tôi chắc chắn chưa chuyển khoản hay đưa tiền cho phụ huynh</label>
        </Notice>
      )}
    </ReasonDialog>
  );
}

function PayDialog({ refund, onClose, onDone }: { refund: Refund; onClose: () => void; onDone: () => void }) {
  const { centerId } = useCenter();
  const byBank = refund.method === "BankTransfer";
  const transfer = useResource(async () => byBank ? financeApi.refundTransfer(centerId, refund.id) : null, [centerId, refund.id]);
  const [paidOn, setPaidOn] = useState(todayIso());
  const [note, setNote] = useState("");
  const [password, setPassword] = useState("");
  const [touched, setTouched] = useState(false);
  const action = useAction();

  async function confirm() {
    setTouched(true);
    if (!password || !paidOn) return;
    const paid = await action.run(() => financeApi.confirmRefundPaid(centerId, refund.id, { paidOn, note: note.trim() || undefined, currentPassword: password }));
    setPassword("");
    setTouched(false);
    if (paid) onDone();
  }

  return (
    <Dialog open size="md" title={`Trả ${formatMoney(refund.amount)} cho ${refund.studentName}`} onClose={onClose} onSubmit={() => void confirm()}
      description={byBank ? "Quét mã bằng app ngân hàng của trung tâm để chuyển, rồi xác nhận bên dưới." : "Đưa tiền mặt cho phụ huynh, rồi xác nhận bên dưới."}
      footer={<><Button onClick={onClose} disabled={action.pending}>Để sau</Button><Button type="submit" variant="primary" pending={action.pending} status={action.status}>Tôi đã trả tiền</Button></>}>
      <ErrorNotice error={transfer.error} onReload={() => void transfer.reload()} />
      {byBank && (transfer.data ? <QrCard intent={transfer.data} /> : !transfer.error && <SkeletonRows rows={3} columns={1} />)}
      <Notice tone="warning">Hệ thống chưa tự đối chiếu được tiền ra với ngân hàng. Chỉ xác nhận khi tiền đã chuyển thành công; sau đó không rút lại được.</Notice>
      <div className="form-grid">
        <Field label="Ngày trả" required>
          {(id) => <input id={id} type="date" value={paidOn} max={todayIso()} onChange={(event) => setPaidOn(event.target.value)} />}
        </Field>
        <Field label="Mật khẩu của bạn" required error={touched && !password ? "Nhập mật khẩu để xác nhận." : null}>
          {(id, describedBy) => <input id={id} type="password" autoComplete="current-password" value={password} aria-describedby={describedBy} onChange={(event) => setPassword(event.target.value)} />}
        </Field>
        <Field label="Ghi chú" className="field-wide" hint="Ví dụ mã giao dịch ngân hàng. Chỉ trung tâm thấy.">
          {(id, describedBy) => <input id={id} value={note} maxLength={300} aria-describedby={describedBy} onChange={(event) => setNote(event.target.value)} />}
        </Field>
      </div>
      <ErrorNotice error={action.error} onDismiss={action.clearError} />
    </Dialog>
  );
}
