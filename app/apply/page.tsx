import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { ApplyForm } from "@/components/apply/apply-forms";

export const metadata: Metadata = { title: "Đăng ký sử dụng cho trung tâm" };

export default function ApplyPage() {
  return (
    <AuthShell
      wide
      title="Đăng ký sử dụng cho trung tâm"
      description="Để lại thông tin liên hệ. Sau khi bạn xác nhận email, nhân viên sẽ gọi lại để kiểm tra giấy tờ và mở trung tâm."
      footer={<>Đã có lời mời? <Link href="/accept-invitation">Nhận lời mời</Link> · Đã có tài khoản? <Link href="/login">Đăng nhập</Link></>}
    >
      <ApplyForm />
    </AuthShell>
  );
}
