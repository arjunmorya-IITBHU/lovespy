import { NextResponse } from "next/server";
import { getOrderById, updateOrder } from "@/lib/server/orders";
import { getAdminSession } from "@/lib/server/session";
import { createShiprocketReturn } from "@/lib/shiprocket";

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

    // Call return helper
    const result = await createShiprocketReturn(order);

    // Update order logistics status to show return in progress
    const updates = {
      shiprocketStatus: "Processing" as const, // Or return initiated
      status: "confirmed" as const // Returns reset to confirmed/processing state
    };
    await updateOrder(order.id, updates);

    return NextResponse.json({
      success: true,
      message: "Return order registered with Shiprocket successfully.",
      returnOrderId: result.return_order_id,
      returnShipmentId: result.return_shipment_id
    });
  } catch (error: any) {
    console.error("Error creating return order:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
