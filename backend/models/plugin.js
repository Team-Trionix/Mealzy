module.exports = function jsonPlugin(schema) {
  schema.set("toJSON", {
    virtuals: false,
    versionKey: false,
    transform(doc, ret) {
      ret.id = String(ret._id);
      ret._id = ret.id;
      delete ret.password;
      return ret;
    },
  });
};
