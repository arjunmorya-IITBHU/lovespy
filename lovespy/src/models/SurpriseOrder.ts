import { Schema, model, models } from "mongoose";

// Custom surprise page orders, in the same shape the admin panel uses.
const SurpriseOrderSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    orderNumber: { type: String, required: true, unique: true },
    parentOrderId: { type: String, index: true },
    userId: { type: String, index: true, default: "" },
    orderStatus: { type: String, default: "New Order" },
    paymentStatus: { type: String, default: "paid" },
    price: { type: Number, default: 299 },
  },
  { timestamps: true, strict: false, minimize: false }
);

export default models.SurpriseOrder || model("SurpriseOrder", SurpriseOrderSchema);
