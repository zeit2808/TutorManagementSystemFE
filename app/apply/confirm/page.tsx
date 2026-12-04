import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { ConfirmApplication } from "@/components/apply/apply-forms";

export const metadata: Metadata = { title: "Xác nhận email đơn đăng ký", referrer: "no-referrer" };

export default async function ConfirmApplicationPage({ searchParams }: PageProps<"/apply/confirm">) {
  const params = await searchParams;
  return (
    <AuthShell title="Xác nhận email" description="Xác nhận để đơn đăng ký sử dụng được gửi tới bộ phận duyệt.">
      <ConfirmApplication token={typeof params.token === "string" ? params.token : ""} />
    </AuthShell>
  );
}
