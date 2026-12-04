import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { ApplicationStatus } from "@/components/apply/apply-forms";

export const metadata: Metadata = { title: "Trạng thái đơn đăng ký", referrer: "no-referrer" };

export default async function ApplicationStatusPage({ searchParams }: PageProps<"/apply/status">) {
  const params = await searchParams;
  return (
    <AuthShell title="Trạng thái đơn đăng ký" description="Link riêng gửi qua email, không cần đăng nhập. Đừng chia sẻ link này.">
      <ApplicationStatus token={typeof params.token === "string" ? params.token : ""} />
    </AuthShell>
  );
}
