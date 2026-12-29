import { PaymentCallback } from "@/components/payment-callback";

export const dynamic = "force-dynamic";

export default async function PaymentCallbackPage({
  searchParams,
}: {
  searchParams: Promise<{ reference?: string; trxref?: string }>;
}) {
  const params = await searchParams;
  return <PaymentCallback reference={params.reference || params.trxref || ""}/>;
}
