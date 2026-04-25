const express = require("express");
const router = express.Router();

const wrapAsync = require("../utils/wrapAsync.js");
const { isLoggedIn } = require("../middleware.js");
const groupTripController = require("../controllers/groupTrips.js");

router.get("/my", isLoggedIn, wrapAsync(groupTripController.myGroupTrips));

router
  .route("/listings/:id/new")
  .get(isLoggedIn, wrapAsync(groupTripController.renderNewForm))
  .post(isLoggedIn, wrapAsync(groupTripController.createGroupTrip));

router.patch(
  "/:tripId/members/:memberId/toggle-paid",
  isLoggedIn,
  wrapAsync(groupTripController.markMemberPaid)
);

router.patch("/:tripId/cancel", isLoggedIn, wrapAsync(groupTripController.cancelGroupTrip));

module.exports = router;
