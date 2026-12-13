import { OrderDetailsContent } from "@/components/order/order-details-content";

export default async function OrderDetailsPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const { orderId } = await params;
  return <OrderDetailsContent orderId={orderId} />;
}
