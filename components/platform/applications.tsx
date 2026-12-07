"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, Check, ClipboardList, Inbox, Phone, RefreshCcw, Search, X } from "lucide-react";
import { ApiError, organizationsApi, type ApproveCenterApplicationResult, type CenterApplication, type CenterApplicationStatus } from "@/lib/api";
import { useAction, useResource } from "@/lib/hooks/use-resource";
import { formatDateTime } from "@/lib/format";
import { centerApplicationScales, centerApplicationStatus } from "@/lib/labels";
import { validateOptional, validateRequired, validateTaxCode, validateVietnamMobile } from "@/lib/validation";
import { Badge, BackButton, Button, ButtonLink, Dialog, EmptyState, ErrorNotice, Field, KeyValue, Notice, PageHeader, Pagination, Panel, Segmented, SkeletonRows } from "@/components/ui/primitives";
import { ReasonDialog } from "@/components/ui/reason-dialog";

const PAGE_SIZE = 25;
const scaleLabel = (value: string) => centerApplicationScales.find((scale) => scale.value === value)?.label ?? value;
const statusOf = (value: string) => centerApplicationStatus[value] ?? { label: value, tone: "neutral" as const };

/** Applications from the public "đăng ký sử dụng" form. Waiting ones come oldest first. */
export function PlatformApplications() {
  const [filter, setFilter] = useState<CenterApplicationStatus>("Submitted");
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = window.setTimeout(() => { setSearch(query.trim()); setPage(1); }, 300);
    return () => window.clearTimeout(timer);
  }, [query]);

  const list = useResource(
    () => organizationsApi.platformListApplications({ status: filter, search: search || undefined, page, pageSize: PAGE_SIZE }),
    [filter, search, page],
  );
  const counts = useResource(() => organizationsApi.platformApplicationCounts(), []);
  const reload = () => { void list.reload(); void counts.reload(); };
  const rows = list.data?.items;

  return (
    <>
      <PageHeader
        title="Đơn đăng ký sử dụng"
        description="Chủ trung tâm gửi từ trang công khai. Đơn chỉ tới đây sau khi người gửi xác nhận email; gọi điện kiểm tra giấy tờ trước khi duyệt."
        actions={<Button icon={<RefreshCcw aria-hidden="true" />} onClick={reload} pending={list.loading && Boolean(list.data)}>Làm mới</Button>}
      />
      <ErrorNotice error={list.error ?? counts.error} onReload={reload} />
      <Panel flush>
        <div className="toolbar">
          <Segmented
            label="Lọc theo trạng thái"
            value={filter}
            onChange={(value) => { setFilter(value); setPage(1); }}
            options={[
              { value: "Submitted", label: "Chờ duyệt", count: counts.data?.submitted },
              { value: "EmailPending", label: "Chờ xác nhận email", count: counts.data?.emailPending },
              { value: "Approved", label: "Đã duyệt", count: counts.data?.approved },
              { value: "Rejected", label: "Từ chối", count: counts.data?.rejected },
              { value: "Expired", label: "Hết hạn", count: counts.data?.expired },
            ]}
          />
          <label className="search">
            <Search aria-hidden="true" />
            <span className="sr-only">Tìm đơn</span>
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tên, email, người liên hệ, SĐT…" />
          </label>
        </div>
        {!rows ? (
          <SkeletonRows rows={6} columns={5} />
        ) : rows.length === 0 ? (
          <EmptyState icon={<Inbox aria-hidden="true" />} title={query ? "Không có đơn phù hợp" : "Không có đơn ở trạng thái này"} />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Trung tâm</th><th>Người liên hệ</th><th>Quy mô</th><th>Gửi lúc</th><th>Trạng thái</th><th className="col-actions"><span className="sr-only">Mở</span></th></tr></thead>
              <tbody>
                {rows.map((row) => {
                  const status = statusOf(row.status);
                  return (
                    <tr key={row.id}>
                      <td><Link className="row-link" href={`/platform/applications/${row.id}`}>{row.centerName}</Link><br /><span className="col-muted">{row.province}</span></td>
                      <td className="col-muted">{row.contactName}<br />{row.email} · {row.phone}</td>
                      <td className="col-muted">{scaleLabel(row.scale)}</td>
                      <td className="col-muted">{formatDateTime(row.emailConfirmedAtUtc ?? row.createdAtUtc)}</td>
                      <td><Badge tone={status.tone}>{status.label}</Badge></td>
                      <td className="col-actions"><ButtonLink size="sm" variant="soft" href={`/platform/applications/${row.id}`} trailing={<ArrowRight aria-hidden="true" />}>{row.status === "Submitted" ? "Xử lý" : "Xem"}</ButtonLink></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {list.data && <Pagination page={page} pageSize={list.data.pageSize} total={list.data.totalCount} onChange={setPage} />}
      </Panel>
    </>
  );
}

export function PlatformApplicationDetail({ applicationId }: { applicationId: string }) {
  const [approving, setApproving] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [notice, setNotice] = useState<ReactNode>(null);
  const resource = useResource(() => organizationsApi.platformGetApplication(applicationId), [applicationId]);
  const application = resource.data ?? undefined;
  const notFound = resource.error instanceof ApiError && resource.error.status === 404;
  const status = application && statusOf(application.status);

  return (
    <>
      <BackButton href="/platform/applications">Tất cả đơn</BackButton>
      <PageHeader
        title={application?.centerName ?? "Đơn đăng ký"}
        description={application && `${application.province} · ${scaleLabel(application.scale)}`}
        meta={status && <Badge tone={status.tone}>{status.label}</Badge>}
        actions={application?.status === "Submitted" && (
          <>
            <Button icon={<X aria-hidden="true" />} onClick={() => setRejecting(true)}>Từ chối</Button>
            <Button variant="primary" icon={<Check aria-hidden="true" />} onClick={() => setApproving(true)}>Duyệt & tạo trung tâm</Button>
          </>
        )}
      />
      {notice}
      {!notFound && <ErrorNotice error={resource.error} onReload={() => void resource.reload()} />}
      {notFound && <Notice tone="danger">Không tìm thấy đơn này.</Notice>}

      <div className="detail-grid detail-grid-wide">
        <div className="stack">
          <Panel title="Trung tâm">
            {application ? (
              <div className="panel-body">
                <KeyValue items={[
                  { label: "Tên trung tâm", value: application.centerName },
                  { label: "Tỉnh/thành", value: application.province },
                  { label: "Quy mô", value: scaleLabel(application.scale) },
                  { label: "Nhu cầu", value: application.note ? <span className="pre-line">{application.note}</span> : <span className="col-muted">Không ghi</span> },
                ]} />
              </div>
            ) : notFound ? <EmptyState icon={<ClipboardList aria-hidden="true" />} title="Không có dữ liệu" /> : <SkeletonRows rows={4} columns={2} />}
          </Panel>
          {application && (
            <Panel title="Người liên hệ">
              <div className="panel-body">
                <KeyValue items={[
                  { label: "Họ tên", value: application.contactName },
                  { label: "Email", value: <a href={`mailto:${application.email}`}>{application.email}</a> },
                  { label: "Số điện thoại", value: <a href={`tel:${application.phone}`}>{application.phone}</a> },
                ]} />
              </div>
            </Panel>
          )}
        </div>
        {application && (
          <Panel title="Tiến trình xử lý">
            <div className="panel-body">
              <ApplicationProgress application={application} />
            </div>
          </Panel>
        )}
      </div>

      {approving && application && (
        <ApproveApplicationDialog
          application={application}
          onClose={() => setApproving(false)}
          onApproved={(result) => {
            setApproving(false);
            setNotice(result.invitationSent ? (
              <Notice tone="success" action={<ButtonLink size="sm" href={`/platform/centers/${result.centerId}`}>Mở trung tâm</ButtonLink>}>
                Đã tạo trung tâm và gửi lời mời chủ trung tâm tới <strong>{result.application.email}</strong>
                {result.invitationExpiresAtUtc && <> (hết hạn {formatDateTime(result.invitationExpiresAtUtc)})</>}.
              </Notice>
            ) : (
              <Notice tone="warning" title="Đã tạo trung tâm nhưng chưa gửi được lời mời" action={<ButtonLink size="sm" href={`/platform/centers/${result.centerId}`}>Mời từ trang trung tâm</ButtonLink>}>
                {result.invitationProblem ?? "Lời mời không gửi được."}
              </Notice>
            ));
            void resource.reload();
          }}
        />
      )}

      {rejecting && (
        <ReasonDialog
          open
          title="Từ chối đơn"
          label="Lý do (gửi cho người đăng ký)"
          confirmLabel="Từ chối"
          variant="danger"
          description="Người gửi nhận email kèm lý do và có thể gửi đơn mới sau."
          onClose={() => setRejecting(false)}
          onConfirm={async (reason) => {
            await organizationsApi.platformRejectApplication(applicationId, reason);
            setNotice(<Notice tone="success">Đã từ chối đơn và gửi email báo lý do.</Notice>);
            await resource.reload();
          }}
        />
      )}
    </>
  );
}

type StepState = "done" | "current" | "failed" | "todo";

/** Where the application stands: sent, email confirmed, reviewed, center opened. */
function ApplicationProgress({ application: a }: { application: CenterApplication }) {
  const confirmed = Boolean(a.emailConfirmedAtUtc);
  const reviewer = a.reviewedByName ? ` · ${a.reviewedByName}` : "";
  const steps: Array<{ title: string; state: StepState; detail?: ReactNode }> = [
    { title: "Gửi đơn", state: "done", detail: formatDateTime(a.createdAtUtc) },
    confirmed
      ? { title: "Xác nhận email", state: "done", detail: formatDateTime(a.emailConfirmedAtUtc!) }
      : a.status === "Expired"
        ? { title: "Xác nhận email", state: "failed", detail: `Hết hạn lúc ${formatDateTime(a.expiresAtUtc)}, người gửi không xác nhận.` }
        : { title: "Xác nhận email", state: "current", detail: `Chờ người gửi bấm link, hạn tới ${formatDateTime(a.expiresAtUtc)}.` },
    a.status === "Approved"
      ? { title: "Kiểm tra & duyệt", state: "done", detail: `${a.reviewedAtUtc ? formatDateTime(a.reviewedAtUtc) : ""}${reviewer}` }
      : a.status === "Rejected"
        ? { title: "Từ chối", state: "failed", detail: <>{a.reviewedAtUtc && formatDateTime(a.reviewedAtUtc)}{reviewer}{a.reviewNote && <span className="progress-note">Lý do: {a.reviewNote}</span>}</> }
        : a.status === "Submitted"
          ? { title: "Kiểm tra & duyệt", state: "current", detail: <>Gọi <a href={`tel:${a.phone}`}><Phone aria-hidden="true" />{a.phone}</a> để kiểm tra giấy tờ, rồi duyệt hoặc từ chối.</> }
          : { title: "Kiểm tra & duyệt", state: "todo" },
    a.centerId
      ? { title: "Mở trung tâm", state: "done", detail: <>Đã gửi lời mời chủ trung tâm. <Link className="row-link" href={`/platform/centers/${a.centerId}`}>Mở hồ sơ trung tâm</Link></> }
      : { title: "Mở trung tâm", state: "todo", detail: a.status === "Submitted" ? "Duyệt xong, hệ thống tạo trung tâm và gửi lời mời qua email." : undefined },
  ];
  return (
    <ol className="progress-steps">
      {steps.map((step) => (
        <li key={step.title} className={`is-${step.state}`} aria-current={step.state === "current" ? "step" : undefined}>
          <span className="progress-dot" aria-hidden="true">{step.state === "done" ? <Check /> : step.state === "failed" ? <X /> : null}</span>
          <div>
            <strong>{step.title}</strong>
            {step.detail && <p>{step.detail}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}

function ApproveApplicationDialog({ application, onClose, onApproved }: { application: CenterApplication; onClose: () => void; onApproved: (result: ApproveCenterApplicationResult) => void }) {
  const [values, setValues] = useState({
    legalName: "",
    displayName: application.centerName,
    taxCode: "",
    businessRegistrationNumber: "",
    address: "",
    contactPhone: application.phone,
  });
  const [touched, setTouched] = useState(false);
  const action = useAction();
  const errors: Record<keyof typeof values, string | null> = {
    legalName: validateRequired(values.legalName, 200, "Tên pháp lý"),
    displayName: validateRequired(values.displayName, 150, "Tên hiển thị"),
    taxCode: validateTaxCode(values.taxCode),
    businessRegistrationNumber: validateOptional(values.businessRegistrationNumber, 50, "Số ĐKKD"),
    address: validateRequired(values.address, 500, "Địa chỉ"),
    contactPhone: validateVietnamMobile(values.contactPhone),
  };
  const invalid = Object.values(errors).some(Boolean);

  async function submit() {
    setTouched(true);
    if (invalid) return;
    const result = await action.run(() => organizationsApi.platformApproveApplication(application.id, {
      legalName: values.legalName.trim(),
      displayName: values.displayName.trim(),
      taxCode: values.taxCode.trim(),
      businessRegistrationNumber: values.businessRegistrationNumber.trim() || null,
      address: values.address.trim(),
      contactPhone: values.contactPhone.replace(/[\s.()-]/g, ""),
    }));
    if (result) onApproved(result);
  }

  const input = (key: keyof typeof values, label: string, opts: { span?: boolean; hint?: string; required?: boolean; type?: string } = {}) => (
    <Field key={key} label={label} required={opts.required ?? true} hint={opts.hint} error={touched ? errors[key] : null} className={opts.span ? "span-2" : undefined}>
      {(id, describedBy) => <input id={id} aria-describedby={describedBy} type={opts.type ?? "text"} value={values[key]} onChange={(event) => setValues({ ...values, [key]: event.target.value })} />}
    </Field>
  );

  return (
    <Dialog open size="lg" title={`Duyệt đơn ${application.centerName}`}
      description={<>Nhập thông tin pháp lý đã kiểm tra với chủ trung tâm. Hệ thống tạo trung tâm ở trạng thái <strong>Đã duyệt</strong> rồi gửi lời mời chủ trung tâm tới <strong>{application.email}</strong> (hạn 48 giờ).</>}
      onClose={onClose} onSubmit={submit}
      footer={<><Button onClick={onClose} disabled={action.pending}>Đóng</Button><Button type="submit" variant="primary" pending={action.pending} status={action.status}>Duyệt & gửi lời mời</Button></>}>
      <div className="form-grid">
        {input("legalName", "Tên pháp lý", { span: true, hint: "Theo giấy đăng ký kinh doanh." })}
        {input("displayName", "Tên hiển thị")}
        {input("taxCode", "Mã số thuế", { hint: "10 số (có thể kèm -XXX); hộ kinh doanh dùng 12 số CCCD của chủ hộ." })}
        {input("businessRegistrationNumber", "Số ĐKKD", { required: false })}
        {input("contactPhone", "Điện thoại liên hệ", { type: "tel" })}
        {input("address", "Địa chỉ", { span: true })}
      </div>
      <ErrorNotice error={action.error} />
    </Dialog>
  );
}
