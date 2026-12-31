import { TuitionWorkspace } from "@/components/center/tuition";

/** `?tab=transfers` opens the transfer queue, where a payment that has not been booked is looked up. */
export default async function TuitionPage({ searchParams }: PageProps<"/centers/[centerId]/tuition">) {
  const { tab } = await searchParams;
  return <TuitionWorkspace initialTab={tab === "transfers" ? tab : undefined} />;
}
