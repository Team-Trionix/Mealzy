const mongoose = require("mongoose");
const jsonPlugin = require("./plugin");

const messageSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, trim: true, default: "" },
    topic: { type: String, trim: true, default: "" },
    message: { type: String, required: true, trim: true, maxlength: 3000 },
  },
  { timestamps: true }
);

messageSchema.plugin(jsonPlugin);

module.exports = mongoose.model("Message", messageSchema);
