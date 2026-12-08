import { NextResponse } from "next/server";
import { getOrderById, updateOrder } from "@/lib/server/orders";
import { getAdminSession } from "@/lib/server/session";
import { createShiprocketOrder } from "@/lib/shiprocket";

export async function POST(request: Request) {
  const admin = await getAdminSession();
  if (!admin) return NextResponse.json({ success: false, error: "Admin login required." }, { status: 401 });
  try {
    const { orderId } = await request.json();
    if (!orderId) {
      return NextResponse.json({ success: false, error: "Missing orderId parameter." }, { status: 400 });
    }

    const order: any = await getOrderById(orderId);

    if (!order) {
      return NextResponse.json({ success: false, error: "Order not found." }, { status: 404 });
    }

    // Dispatch Order to Shiprocket
    const result = await createShiprocketOrder(order);

    // Update order with shiprocket order id and status
    const updates = {
      shiprocketOrderId: result.order_id,
      shiprocketStatus: "Processing" as const,
      status: "confirmed" as const // Sync standard status to confirmed
    };

    await updateOrder(order.id, updates);

    return NextResponse.json({
      success: true,
      message: "Order dispatched to Shiprocket successfully.",
      shiprocketOrderId: result.order_id,
      shipmentId: result.shipment_id
    });
  } catch (error: any) {
    console.error("Error in dispatch API:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
