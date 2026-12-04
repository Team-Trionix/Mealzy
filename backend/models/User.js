const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const jsonPlugin = require("./plugin");

const userSchema = new mongoose.Schema(
  {
    orgName: { type: String, required: true, trim: true, minlength: 3, maxlength: 120 },
    orgType: { type: String, required: true, trim: true },
    role: { type: String, enum: ["donor", "recipient", "admin"], default: "donor", index: true },
    regNo: { type: String, trim: true, default: "" },
    phone: { type: String, required: true, trim: true, unique: true },
    email: { type: String, required: true, trim: true, lowercase: true, unique: true },
    address: { type: String, required: true, trim: true },
    about: { type: String, trim: true, default: "", maxlength: 1000 },
    password: { type: String, required: true, select: false },
    verified: { type: Boolean, default: false },
    lastLoginAt: { type: Date },
  },
  { timestamps: true }
);

userSchema.plugin(jsonPlugin);
userSchema.set("toJSON", {
  versionKey: false,
  transform(doc, ret) {
    ret.id = String(ret._id);
    ret._id = ret.id;
    ret.name = ret.orgName;
    delete ret.password;
    return ret;
  },
});

userSchema.pre("save", async function hash(next) {
  if (!this.isModified("password")) return next();
  this.password = await bcrypt.hash(this.password, 11);
  next();
});

userSchema.methods.checkPassword = function checkPassword(plain) {
  return bcrypt.compare(String(plain), this.password);
};

module.exports = mongoose.model("User", userSchema);
