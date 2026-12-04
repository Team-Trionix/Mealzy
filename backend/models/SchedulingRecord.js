const mongoose = require("mongoose");
const jsonPlugin = require("./plugin");

const schema = new mongoose.Schema(
  {
    event: {
      type: String,
      required: true,
      enum: [
        "ENQUEUED",    
        "DISPATCHED",  
        "APPROVED", "REJECTED", "CANCELLED", "COLLECTED", 
        "RESERVED",    
        "CONFLICT",    
        "SYNC_TEST",   
        "EXPIRED",     
        "EXPIRY_RUN",  
      ],
      index: true,
    },
    algorithm: { type: String, enum: ["FCFS", "PRIORITY", "MANUAL", "SYSTEM"], default: "SYSTEM" },
    request: { type: mongoose.Schema.Types.ObjectId, ref: "Request", index: true },
    food: { type: mongoose.Schema.Types.ObjectId, ref: "Food" },
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    donor: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    foodName: { type: String, default: "" },
    quantity: { type: Number },
    priorityScore: { type: Number },
    fcfsPosition: { type: Number },
    priorityPosition: { type: Number },
    detail: { type: String, default: "" },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

schema.index({ createdAt: -1 });
schema.plugin(jsonPlugin);

module.exports = mongoose.model("SchedulingRecord", schema);
