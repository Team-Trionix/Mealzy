const mongoose = require("mongoose");
const jsonPlugin = require("./plugin");

const foodSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    type: { type: String, trim: true, default: "Cooked meal" },
    icon: { type: String, default: "🍲" },
    quantity: { type: Number, required: true, min: 0 }, 
    total: { type: Number, required: true, min: 1 },   
    location: { type: String, required: true, trim: true, maxlength: 250 },
    deadline: { type: Date, required: true },           
    expiry: { type: Date },                            
    instructions: { type: String, trim: true, default: "", maxlength: 1000 },
    image: { type: String, default: "" },               
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    status: { type: String, enum: ["active", "unavailable"], default: "active" },
    suspended: { type: Boolean, default: false },       
    expired: { type: Boolean, default: false },         
    expiredAt: { type: Date },
  },
  { timestamps: true }
);

foodSchema.index({ deadline: 1, expired: 1 });
foodSchema.plugin(jsonPlugin);

module.exports = mongoose.model("Food", foodSchema);
