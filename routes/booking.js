const express = require("express");
const router = express.Router({ mergeParams: true });

const wrapAsync = require("../utils/wrapAsync.js");
const { isLoggedIn, validateBooking } = require("../middleware.js");
const bookingController = require("../controllers/bookings.js");

router.get("/my", isLoggedIn, wrapAsync(bookingController.myBookings));

router.get("/host", isLoggedIn, wrapAsync(bookingController.hostBookings));

router.post(
  "/listings/:id",
  isLoggedIn,
  validateBooking,
  wrapAsync(bookingController.createBooking)
);

router.patch("/:id/cancel", isLoggedIn, wrapAsync(bookingController.cancelBooking));

module.exports = router;
