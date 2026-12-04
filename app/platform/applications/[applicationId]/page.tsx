import { PlatformApplicationDetail } from "@/components/platform/applications";

export default async function PlatformApplicationPage({ params }: PageProps<"/platform/applications/[applicationId]">) {
  const { applicationId } = await params;
  return <PlatformApplicationDetail applicationId={applicationId} />;
}
