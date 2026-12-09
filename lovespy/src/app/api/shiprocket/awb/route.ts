import { NextResponse } from "next/server";
import { getOrderById, updateOrder } from "@/lib/server/orders";
import { getAdminSession } from "@/lib/server/session";
import { generateShiprocketAWB } from "@/lib/shiprocket";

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

    // AWB assignment requires a shipment ID. In simulator mode we fallback.
    const shipmentId = order.shiprocketShipmentId || order.shiprocketOrderId || `SH-${Date.now()}`;
    if (!shipmentId) {
      return NextResponse.json({ success: false, error: "Order must be dispatched before generating AWB." }, { status: 400 });
    }

    const result = await generateShiprocketAWB(shipmentId);

    // Update order with AWB code, courier, and status
    const updates = {
      shiprocketAwb: result.awb_code,
      shiprocketCourier: result.courier_name,
      shiprocketStatus: "Packed" as const, // Transition to Packed on AWB generation
      shiprocketDispatchDate: new Date().toISOString().split("T")[0],
      status: "packed" as const // Sync standard status to packed
    };

    await updateOrder(order.id, updates);

    return NextResponse.json({
      success: true,
      message: "AWB generated successfully.",
      awbCode: result.awb_code,
      courierName: result.courier_name
    });
  } catch (error: any) {
    console.error("Error generating AWB:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
