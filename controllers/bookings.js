const Booking = require("../models/booking");
const Listing = require("../models/listing");

function normalizeDate(value) {
  const date = new Date(value);
  date.setHours(0, 0, 0, 0);
  return date;
}

async function hasOverlappingBooking(listingId, checkIn, checkOut) {
  const existingBooking = await Booking.findOne({
    listing: listingId,
    status: "confirmed",
    checkIn: { $lt: checkOut },
    checkOut: { $gt: checkIn },
  });

  return Boolean(existingBooking);
}

module.exports.createBooking = async (req, res) => {
  const { id } = req.params;
  const listing = await Listing.findById(id).populate("owner");

  if (!listing) {
    req.flash("error", "Listing does not exist");
    return res.redirect("/listings");
  }

  if (listing.owner._id.equals(req.user._id)) {
    req.flash("error", "You cannot book your own listing");
    return res.redirect(`/listings/${id}`);
  }

  const checkIn = normalizeDate(req.body.booking.checkIn);
  const checkOut = normalizeDate(req.body.booking.checkOut);
  const guests = Number(req.body.booking.guests);
  const today = normalizeDate(new Date());

  if (checkIn < today || checkOut <= checkIn) {
    req.flash("error", "Please select valid check-in and check-out dates");
    return res.redirect(`/listings/${id}`);
  }

  if (await hasOverlappingBooking(id, checkIn, checkOut)) {
    req.flash("error", "This listing is already booked for those dates");
    return res.redirect(`/listings/${id}`);
  }

  const nights = Math.ceil((checkOut - checkIn) / (1000 * 60 * 60 * 24));
  const totalPrice = nights * listing.price;

  await Booking.create({
    listing: listing._id,
    guest: req.user._id,
    host: listing.owner._id,
    checkIn,
    checkOut,
    guests,
    nights,
    totalPrice,
  });

  req.flash("success", "Booking confirmed successfully!");
  res.redirect("/bookings/my");
};

module.exports.myBookings = async (req, res) => {
  const bookings = await Booking.find({ guest: req.user._id })
    .populate("listing")
    .populate("host")
    .sort({ createdAt: -1 });

  res.render("bookings/my", { bookings });
};

module.exports.hostBookings = async (req, res) => {
  const bookings = await Booking.find({ host: req.user._id })
    .populate("listing")
    .populate("guest")
    .sort({ createdAt: -1 });

  const listings = await Listing.find({ owner: req.user._id });
  const confirmedBookings = bookings.filter((booking) => booking.status === "confirmed");
  const cancelledBookings = bookings.filter((booking) => booking.status === "cancelled");
  const totalEarnings = confirmedBookings.reduce((sum, booking) => sum + booking.totalPrice, 0);
  const totalNights = confirmedBookings.reduce((sum, booking) => sum + booking.nights, 0);
  const totalGuests = confirmedBookings.reduce((sum, booking) => sum + booking.guests, 0);
  const averageNightlyPrice = listings.length
    ? Math.round(listings.reduce((sum, listing) => sum + (listing.price || 0), 0) / listings.length)
    : 0;
  const potentialMonthlyRevenue = listings.reduce(
    (sum, listing) => sum + ((listing.price || 0) * 30),
    0
  );
  const averageBookingValue = confirmedBookings.length
    ? Math.round(totalEarnings / confirmedBookings.length)
    : 0;
  const cancellationRate = bookings.length
    ? Math.round((cancelledBookings.length / bookings.length) * 100)
    : 0;
  const occupancyRate = listings.length
    ? Math.min(Math.round((totalNights / (listings.length * 30)) * 100), 100)
    : 0;

  const listingStats = listings.map((listing) => {
    const listingBookings = confirmedBookings.filter(
      (booking) => booking.listing && booking.listing._id.equals(listing._id)
    );
    const earnings = listingBookings.reduce((sum, booking) => sum + booking.totalPrice, 0);
    const nights = listingBookings.reduce((sum, booking) => sum + booking.nights, 0);

    return {
      listing,
      bookings: listingBookings.length,
      earnings,
      nights,
    };
  }).sort((a, b) => b.earnings - a.earnings);

  const topListing = listingStats[0] || null;
  const monthlyRevenueMap = {};
  const monthFormatter = new Intl.DateTimeFormat("en-IN", {
    month: "short",
    year: "numeric",
  });

  confirmedBookings.forEach((booking) => {
    const label = monthFormatter.format(booking.createdAt || booking.checkIn);
    monthlyRevenueMap[label] = (monthlyRevenueMap[label] || 0) + booking.totalPrice;
  });

  const monthlyRevenue = Object.entries(monthlyRevenueMap).map(([month, revenue]) => ({
    month,
    revenue,
  }));

  const maxMonthlyRevenue = monthlyRevenue.length
    ? Math.max(...monthlyRevenue.map((item) => item.revenue))
    : 0;

  res.render("bookings/host", {
    bookings,
    analytics: {
      listingsCount: listings.length,
      totalBookings: bookings.length,
      confirmedBookings: confirmedBookings.length,
      cancelledBookings: cancelledBookings.length,
      totalEarnings,
      averageNightlyPrice,
      potentialMonthlyRevenue,
      totalNights,
      totalGuests,
      averageBookingValue,
      cancellationRate,
      occupancyRate,
      listingStats,
      topListing,
      monthlyRevenue,
      maxMonthlyRevenue,
    },
  });
};

module.exports.cancelBooking = async (req, res) => {
  const { id } = req.params;
  const booking = await Booking.findById(id);

  if (!booking) {
    req.flash("error", "Booking not found");
    return res.redirect("/bookings/my");
  }

  const isGuest = booking.guest.equals(req.user._id);
  const isHost = booking.host.equals(req.user._id);

  if (!isGuest && !isHost) {
    req.flash("error", "You do not have permission to cancel this booking");
    return res.redirect("/bookings/my");
  }

  booking.status = "cancelled";
  await booking.save();

  req.flash("success", "Booking cancelled");
  res.redirect(isHost ? "/bookings/host" : "/bookings/my");
};
