const GroupTrip = require("../models/groupTrip");
const Listing = require("../models/listing");

function normalizeDate(value) {
  const date = new Date(value);
  date.setHours(0, 0, 0, 0);
  return date;
}

function normalizeMembers(rawMembers, organizer, perPersonAmount) {
  const memberRows = Array.isArray(rawMembers) ? rawMembers : [];
  const friends = memberRows
    .map((member) => ({
      name: member.name,
      email: member.email,
      amount: perPersonAmount,
      paid: false,
    }))
    .filter((member) => member.name && member.name.trim().length > 0);

  return [
    {
      name: organizer.username,
      email: organizer.email,
      amount: perPersonAmount,
      paid: true,
    },
    ...friends,
  ];
}

module.exports.renderNewForm = async (req, res) => {
  const { id } = req.params;
  const listing = await Listing.findById(id).populate("owner");

  if (!listing) {
    req.flash("error", "Listing does not exist");
    return res.redirect("/listings");
  }

  if (listing.owner._id.equals(req.user._id)) {
    req.flash("error", "You cannot create a group trip for your own listing");
    return res.redirect(`/listings/${id}`);
  }

  res.render("groupTrips/new", { listing });
};

module.exports.createGroupTrip = async (req, res) => {
  const { id } = req.params;
  const listing = await Listing.findById(id).populate("owner");

  if (!listing) {
    req.flash("error", "Listing does not exist");
    return res.redirect("/listings");
  }

  const groupTripData = req.body.groupTrip;
  const checkIn = normalizeDate(groupTripData.checkIn);
  const checkOut = normalizeDate(groupTripData.checkOut);
  const today = normalizeDate(new Date());
  const guests = Number(groupTripData.guests);

  if (checkIn < today || checkOut <= checkIn || guests < 2) {
    req.flash("error", "Please enter valid group trip details");
    return res.redirect(`/group-trips/listings/${id}/new`);
  }

  const nights = Math.ceil((checkOut - checkIn) / (1000 * 60 * 60 * 24));
  const totalPrice = nights * listing.price;
  const perPersonAmount = Math.ceil(totalPrice / guests);
  const members = normalizeMembers(groupTripData.members, req.user, perPersonAmount).slice(0, guests);

  while (members.length < guests) {
    members.push({
      name: `Friend ${members.length}`,
      email: "",
      amount: perPersonAmount,
      paid: false,
    });
  }

  await GroupTrip.create({
    listing: listing._id,
    organizer: req.user._id,
    host: listing.owner._id,
    tripName: groupTripData.tripName || `${listing.location} group trip`,
    checkIn,
    checkOut,
    nights,
    guests,
    totalPrice,
    perPersonAmount,
    members,
  });

  req.flash("success", "Group trip created with split amount!");
  res.redirect("/group-trips/my");
};

module.exports.myGroupTrips = async (req, res) => {
  const groupTrips = await GroupTrip.find({ organizer: req.user._id })
    .populate("listing")
    .populate("host")
    .sort({ createdAt: -1 });

  res.render("groupTrips/my", { groupTrips });
};

module.exports.markMemberPaid = async (req, res) => {
  const { tripId, memberId } = req.params;
  const groupTrip = await GroupTrip.findOne({
    _id: tripId,
    organizer: req.user._id,
  });

  if (!groupTrip) {
    req.flash("error", "Group trip not found");
    return res.redirect("/group-trips/my");
  }

  const member = groupTrip.members.id(memberId);
  if (member) {
    member.paid = !member.paid;
    await groupTrip.save();
  }

  res.redirect("/group-trips/my");
};

module.exports.cancelGroupTrip = async (req, res) => {
  const { tripId } = req.params;
  const groupTrip = await GroupTrip.findOne({
    _id: tripId,
    organizer: req.user._id,
  });

  if (!groupTrip) {
    req.flash("error", "Group trip not found");
    return res.redirect("/group-trips/my");
  }

  groupTrip.status = "cancelled";
  await groupTrip.save();
  req.flash("success", "Group trip cancelled");
  res.redirect("/group-trips/my");
};
