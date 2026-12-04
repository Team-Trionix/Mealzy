const mongoose = require("mongoose");
const jsonPlugin = require("./plugin");

const ACTIVE = ["pending", "approved", "ready"];

const requestSchema = new mongoose.Schema(
  {
    food: { type: mongoose.Schema.Types.ObjectId, ref: "Food", required: true, index: true },
    foodName: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
    note: { type: String, trim: true, default: "", maxlength: 600 },
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    donor: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    priority: { type: Number, default: 0 }, 
    status: { type: String, enum: ["pending", "approved", "ready", "collected", "rejected"], default: "pending", index: true },
    collectedAt: { type: Date },
  },
  { timestamps: true }
);

requestSchema.plugin(jsonPlugin);

const Request = mongoose.model("Request", requestSchema);
Request.ACTIVE = ACTIVE;
module.exports = Request;
