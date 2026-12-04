const router = require("express").Router();
const Food = require("../models/Food");
const Request = require("../models/Request");
const { protect, requireRole } = require("../middleware/auth");
const { ApiError, asyncHandler, isObjectId } = require("../utils/http");
const { foodJSON } = require("../utils/serialize");

const MAX_IMAGE = 3 * 1024 * 1024; 

function parseDate(v, label) {
  const d = new Date(v);
  if (!v || isNaN(d.getTime())) throw new ApiError(400, `${label} is not a valid date.`);
  return d;
}
function cleanImage(v) {
  if (!v) return "";
  const s = String(v);
  if (!/^data:image\/(jpeg|png|webp|gif);base64,/.test(s)) throw new ApiError(400, "That file is not a valid image.");
  if (s.length > MAX_IMAGE) throw new ApiError(413, "The image is too large.");
  return s;
}
function loadFood(id) {
  if (!isObjectId(id)) throw new ApiError(404, "Listing not found.");
  return Food.findById(id);
}
const canManage = (food, user) => String(food.owner) === String(user._id) || user.role === "admin";

router.get("/", asyncHandler(async (req, res) => {
  const foods = await Food.find({ suspended: { $ne: true } }).sort({ deadline: 1 }).populate("owner", "orgName verified phone");
  res.json(foods.map(foodJSON));
}));

router.get("/mine", protect, asyncHandler(async (req, res) => {
  const foods = await Food.find({ owner: req.user._id }).sort({ createdAt: -1 }).populate("owner", "orgName verified phone");
  res.json(foods.map(foodJSON));
}));

router.get("/:id", asyncHandler(async (req, res) => {
  const food = await loadFood(req.params.id);
  if (!food) throw new ApiError(404, "Listing not found.");
  await food.populate("owner", "orgName verified phone");
  res.json(foodJSON(food));
}));

router.post("/", protect, requireRole("donor"), asyncHandler(async (req, res) => {
  const b = req.body || {};
  const name = String(b.name || "").trim();
  const location = String(b.location || "").trim();
  const quantity = Math.floor(Number(b.quantity));
  if (!name) throw new ApiError(400, "Food name is required.");
  if (!location) throw new ApiError(400, "Pickup location is required.");
  if (!quantity || quantity < 1) throw new ApiError(400, "Quantity must be at least 1.");
  const deadline = parseDate(b.deadline, "Pickup deadline");
  const expiry = b.expiry ? parseDate(b.expiry, "Expiry") : deadline;

  const food = await Food.create({
    name, location, quantity, total: quantity, deadline, expiry,
    type: String(b.type || "Cooked meal").trim(),
    icon: b.icon || "🍲",
    instructions: String(b.instructions || "").trim(),
    image: cleanImage(b.image),
    owner: req.user._id,
  });
  await food.populate("owner", "orgName verified phone");
  res.status(201).json(foodJSON(food));
}));

router.put("/:id", protect, asyncHandler(async (req, res) => {
  const food = await loadFood(req.params.id);
  if (!food) throw new ApiError(404, "Listing not found.");
  if (!canManage(food, req.user)) throw new ApiError(403, "You can only edit your own listings.");

  const b = req.body || {};
  if (b.name !== undefined) {
    if (!String(b.name).trim()) throw new ApiError(400, "Food name is required.");
    food.name = String(b.name).trim();
  }
  if (b.type) food.type = String(b.type).trim();
  if (b.icon) food.icon = b.icon;
  if (b.location !== undefined) {
    if (!String(b.location).trim()) throw new ApiError(400, "Pickup location is required.");
    food.location = String(b.location).trim();
  }
  if (b.quantity !== undefined) {
    const q = Math.floor(Number(b.quantity));
    if (isNaN(q) || q < 0) throw new ApiError(400, "Quantity is not valid.");
    food.quantity = q;
    food.total = Math.max(food.total || 0, q);
  }
  if (b.deadline) {
    food.deadline = parseDate(b.deadline, "Pickup deadline");
    if (food.expired && food.deadline > new Date()) { 
      food.expired = false; food.expiredAt = undefined; food.status = "active";
    }
  }
  if (b.expiry) food.expiry = parseDate(b.expiry, "Expiry");
  if (b.instructions !== undefined) food.instructions = String(b.instructions).trim();
  if (b.image) food.image = cleanImage(b.image);

  await food.save();
  await food.populate("owner", "orgName verified phone");
  res.json(foodJSON(food));
}));

router.patch("/:id/status", protect, asyncHandler(async (req, res) => {
  const status = String(req.body.status || "");
  if (!["active", "unavailable"].includes(status)) throw new ApiError(400, "Invalid status.");
  const food = await loadFood(req.params.id);
  if (!food) throw new ApiError(404, "Listing not found.");
  if (!canManage(food, req.user)) throw new ApiError(403, "You can only change your own listings.");
  if (food.suspended) throw new ApiError(400, "This listing was suspended by an admin.");
  if (status === "active" && (food.expired || food.deadline <= new Date())) {
    throw new ApiError(400, "The pickup time has passed. Edit the listing and set a new deadline first.");
  }
  food.status = status;
  await food.save();
  res.json({ id: String(food._id), status });
}));

router.delete("/:id", protect, asyncHandler(async (req, res) => {
  const food = await loadFood(req.params.id);
  if (!food) throw new ApiError(404, "Listing not found.");
  if (!canManage(food, req.user)) throw new ApiError(403, "You can only delete your own listings.");
  await Request.updateMany(
    { food: food._id, status: { $in: Request.ACTIVE } },
    { $set: { status: "rejected", note: "[Listing removed by donor]" } }
  );
  await food.deleteOne();
  res.json({ message: "Listing deleted." });
}));

module.exports = router;
