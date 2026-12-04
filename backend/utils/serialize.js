const idOf = (x) => String(x && x._id ? x._id : x);
const populated = (x) => (x && x.orgName !== undefined ? x : null);

function foodJSON(f) {
  const owner = populated(f.owner);
  return {
    ...f.toJSON(),
    owner: idOf(f.owner),
    donor: owner ? owner.orgName : "Donor",
    donorVerified: owner ? !!owner.verified : false,
    donorPhone: owner ? owner.phone : "",
  };
}

function recipientView(r) {
  const f = r.food && r.food.name !== undefined ? r.food : null;
  const donor = populated(r.donor);
  return {
    id: idOf(r), _id: idOf(r),
    foodId: idOf(r.food),
    foodName: r.foodName || (f ? f.name : "Food Item"),
    icon: f ? f.icon : "🍱",
    image: f ? f.image : "",
    type: f ? f.type : "Meal",
    quantity: r.quantity,
    note: r.note,
    status: r.status,
    donor: donor ? donor.orgName : "Donor",
    donorVerified: donor ? !!donor.verified : false,
    location: f ? f.location : "Dhaka",
    deadline: f ? f.deadline : r.createdAt,
    instructions: f ? f.instructions : "",
    collectedAt: r.collectedAt,
    createdAt: r.createdAt,
    priority: r.priority,
  };
}

function donorView(r, q) {
  const f = r.food && r.food.name !== undefined ? r.food : null;
  const rec = populated(r.recipient);
  return {
    id: idOf(r), _id: idOf(r),
    foodId: idOf(r.food),
    foodName: r.foodName || (f ? f.name : "Food Item"),
    icon: f ? f.icon : "🍱",
    image: f ? f.image : "",
    quantity: r.quantity,
    note: r.note,
    status: r.status,
    recipient: rec ? rec.orgName : "Recipient",
    recipientId: idOf(r.recipient),
    recipientVerified: rec ? !!rec.verified : false,
    location: f ? f.location : "Dhaka",
    deadline: f ? f.deadline : r.createdAt,
    instructions: f ? f.instructions : "",
    collectedAt: r.collectedAt,
    createdAt: r.createdAt,
    priority: r.priority,
    priorityScore: q ? q.score : r.priority,
    urgency: q ? q.urgency : null,
    fcfsPosition: q ? q.fcfsPosition : null,
    priorityPosition: q ? q.priorityPosition : null,
  };
}

module.exports = { idOf, foodJSON, recipientView, donorView };
