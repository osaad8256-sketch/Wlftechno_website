import { OrderSuccessContent } from "@/components/order/order-success-content";

export default async function OrderSuccessPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const { orderId } = await params;
  return <OrderSuccessContent orderId={orderId} />;
}
