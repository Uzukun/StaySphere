const Listing = require("../models/listing")
const { listingSchema } = require("../schema.js");
const ExpressError = require("../utils/ExpressError.js");
const axios = require("axios");

const activityBank = {
  beaches: ["sunrise beach walk", "water sports session", "beach cafe hopping"],
  food: ["local breakfast trail", "popular street food stop", "dinner at a local favorite"],
  adventure: ["trek or nature trail", "outdoor activity session", "sunset viewpoint visit"],
  culture: ["heritage walk", "museum or local art stop", "old market exploration"],
  shopping: ["local market visit", "souvenir shopping", "handmade craft store stop"],
  relaxation: ["slow morning at the stay", "spa or wellness break", "quiet sunset plan"],
  nightlife: ["evening cafe", "live music spot", "late-night food street"],
  family: ["easy sightseeing route", "family-friendly attraction", "relaxed dinner plan"],
};

const cityProfiles = {
  mumbai: {
    dailyBase: 1800,
    food: ["Vada pav and Irani cafe breakfast", "Bandra or Colaba food walk", "Sea-facing dinner near Marine Drive"],
    culture: ["Gateway of India and Colaba walk", "Chhatrapati Shivaji Maharaj Vastu Sangrahalaya", "Kala Ghoda art lane"],
    shopping: ["Colaba Causeway", "Linking Road market", "High Street Phoenix or local boutiques"],
    relaxation: ["Marine Drive morning walk", "Juhu beach sunset", "Cafe break in Bandra"],
    nightlife: ["Bandra evening cafes", "Lower Parel lounge area", "late-night dessert stop"],
    family: ["Gateway of India ferry view", "Nehru Science Centre", "Juhu beach evening"],
  },
  goa: {
    dailyBase: 2200,
    beaches: ["Calangute or Baga beach morning", "water sports at Candolim", "shack dinner by the beach"],
    food: ["Goan breakfast cafe", "seafood lunch", "local dessert and market snacks"],
    adventure: ["fort ride and coastal route", "water sports session", "sunset at Chapora Fort"],
    relaxation: ["slow beach morning", "spa or pool break", "quiet shack dinner"],
    nightlife: ["beach club evening", "live music shack", "late-night market visit"],
  },
  jaipur: {
    dailyBase: 1400,
    culture: ["Amber Fort visit", "City Palace and Jantar Mantar", "Hawa Mahal photo walk"],
    food: ["kachori and lassi breakfast", "Rajasthani thali lunch", "sweet shop stop"],
    shopping: ["Johari Bazaar", "Bapu Bazaar", "blue pottery and textile shopping"],
    family: ["Amber Fort elephant-view route", "Albert Hall Museum", "Chokhi Dhani evening"],
  },
  delhi: {
    dailyBase: 1700,
    culture: ["India Gate and Kartavya Path", "Humayun's Tomb", "Old Delhi heritage walk"],
    food: ["paratha breakfast", "Chandni Chowk food trail", "Connaught Place dinner"],
    shopping: ["Sarojini Nagar", "Janpath Market", "Dilli Haat"],
    family: ["National Museum", "Lodhi Garden", "India Gate evening"],
  },
  udaipur: {
    dailyBase: 1500,
    culture: ["City Palace visit", "Bagore Ki Haveli", "old city heritage walk"],
    relaxation: ["Lake Pichola morning", "rooftop cafe break", "sunset at Fateh Sagar"],
    food: ["local poha breakfast", "Rajasthani thali", "lake-view dinner"],
    family: ["City Palace", "boat ride", "cultural show evening"],
  },
  bangalore: {
    dailyBase: 1900,
    food: ["South Indian breakfast", "Indiranagar cafe hopping", "brewery or dinner street"],
    culture: ["Bangalore Palace", "Cubbon Park walk", "museum or gallery visit"],
    shopping: ["Commercial Street", "Church Street", "local design stores"],
    relaxation: ["Cubbon Park morning", "cafe workation break", "spa or quiet dinner"],
    nightlife: ["Indiranagar evening", "Koramangala food street", "live music spot"],
  },
};

const packingProfiles = {
  mumbai: ["umbrella or rain jacket", "comfortable walking shoes", "metro/local travel card", "light cotton clothes"],
  goa: ["sunscreen", "beachwear", "flip-flops", "waterproof phone pouch"],
  jaipur: ["sunglasses", "light scarf", "comfortable fort-walk shoes", "reusable water bottle"],
  delhi: ["pollution mask", "comfortable walking shoes", "light jacket in winter", "metro card"],
  udaipur: ["camera", "comfortable lake-walk shoes", "light ethnic outfit", "sunglasses"],
  bangalore: ["light jacket", "umbrella", "laptop charger", "comfortable cafe/work shoes"],
};

const purposePacking = {
  workation: ["laptop", "laptop charger", "power bank", "notebook", "earphones"],
  family: ["basic medicines", "snacks", "extra clothes", "ID proofs for everyone", "travel games"],
  romantic: ["nice dinner outfit", "camera", "perfume", "small surprise gift"],
  adventure: ["sports shoes", "quick-dry clothes", "first-aid kit", "energy bars"],
  luxury: ["formal outfit", "grooming kit", "extra accessories", "reservation confirmations"],
  budget: ["refillable bottle", "compact backpack", "offline maps", "cash in small notes"],
};

const categoryPacking = {
  pools: ["swimwear", "quick-dry towel", "pool slippers"],
  camping: ["torch", "mosquito repellent", "warm layer", "portable charger"],
  farms: ["closed shoes", "mosquito repellent", "casual outdoor clothes"],
  metro: ["metro card", "compact backpack", "noise-cancelling earphones"],
  domes: ["camera", "warm layer", "portable speaker"],
  "5-star": ["formal outfit", "grooming kit", "reservation documents"],
  rooms: ["sleepwear", "toiletry pouch", "laundry bag"],
};

function getCityProfile(location = "") {
  const city = location.toLowerCase();
  return Object.keys(cityProfiles).find((key) => city.includes(key));
}

function getActivityIdeas(cityKey, interest) {
  const cityProfile = cityProfiles[cityKey];
  if (cityProfile && cityProfile[interest]) {
    return cityProfile[interest];
  }

  return activityBank[interest] || activityBank.relaxation;
}

function getDailyBudget(cityKey, interest, travellers) {
  const cityBase = cityKey ? cityProfiles[cityKey].dailyBase : 1300;
  const interestExtra = {
    adventure: 700,
    beaches: 500,
    nightlife: 600,
    shopping: 800,
    food: 300,
    culture: 250,
    relaxation: 400,
    family: 350,
  };

  return (cityBase + (interestExtra[interest] || 250)) * travellers;
}

function generateTripPlan(listing, plannerData) {
  const days = Math.min(Math.max(Number(plannerData.days) || 3, 1), 7);
  const travellers = Math.min(Math.max(Number(plannerData.travellers) || 2, 1), 20);
  const rawInterests = plannerData.interests || [];
  const interests = Array.isArray(rawInterests) ? rawInterests : [rawInterests];
  const selectedInterests = interests.length ? interests : ["food", "culture", "relaxation"];
  const cityKey = getCityProfile(listing.location);
  const recommendedDailyBudgets = Array.from({ length: days }, (_, index) => {
    const interest = selectedInterests[index % selectedInterests.length];
    return getDailyBudget(cityKey, interest, travellers);
  });
  const suggestedActivityBudget = recommendedDailyBudgets.reduce((sum, amount) => sum + amount, 0);
  const minimumTripBudget = listing.price * days + suggestedActivityBudget;
  const budget = Math.max(Number(plannerData.budget) || minimumTripBudget, minimumTripBudget);
  const stayCost = listing.price * days;
  const remainingBudget = budget - stayCost;

  const itinerary = Array.from({ length: days }, (_, index) => {
    const interest = selectedInterests[index % selectedInterests.length];
    const ideas = getActivityIdeas(cityKey, interest);
    const recommendedBudget = recommendedDailyBudgets[index];

    return {
      day: index + 1,
      theme: `${interest.charAt(0).toUpperCase() + interest.slice(1)} day in ${listing.location}`,
      morning: ideas[0],
      afternoon: ideas[1],
      evening: ideas[2],
      budget: recommendedBudget,
    };
  });

  return {
    listing,
    days,
    travellers,
    budget,
    stayCost,
    remainingBudget,
    dailySpend: Math.round(remainingBudget / days),
    interests: selectedInterests,
    itinerary,
    tips: [
      `Keep ${listing.location} sightseeing close to your stay on arrival day.`,
      "Book transport early if your check-in is late or during weekends.",
      "Keep one flexible evening free for local recommendations from the host.",
    ],
  };
}

function uniqueItems(items) {
  return [...new Set(items.filter(Boolean))];
}

function generatePackingChecklist(listing, checklistData) {
  const days = Math.min(Math.max(Number(checklistData.days) || 3, 1), 15);
  const travellers = Math.min(Math.max(Number(checklistData.travellers) || 1, 1), 20);
  const purpose = checklistData.purpose || "budget";
  const cityKey = getCityProfile(listing.location);
  const categories = listing.categories || [];

  const essentials = [
    "government ID proof",
    "phone charger",
    "power bank",
    "wallet and cards",
    "toiletry kit",
    "daily clothes",
  ];

  const cityItems = cityKey ? packingProfiles[cityKey] : ["comfortable walking shoes", "reusable water bottle", "local transport cash"];
  const purposeItems = purposePacking[purpose] || purposePacking.budget;
  const categoryItems = categories.flatMap((category) => categoryPacking[category] || []);
  const quantityItems = [
    `${days + 1} outfit set(s) per traveller`,
    `${travellers} towel(s) if not provided`,
    `${Math.ceil(days / 2)} extra pair(s) of socks`,
  ];

  return {
    listing,
    days,
    travellers,
    purpose,
    city: cityKey || listing.location,
    essentials: uniqueItems(essentials),
    smartItems: uniqueItems([...cityItems, ...purposeItems, ...categoryItems]),
    quantityItems,
    tips: [
      `Pack for ${listing.location} with ${purpose} travel in mind.`,
      "Keep ID proof and booking details in an easy-to-reach pocket.",
      "Use a small day bag for local sightseeing.",
    ],
  };
}



//----------Index Route-------------------------
// module.exports.index = async (req,res)=>{
//     const allListing = await Listing.find({});
//     res.render("listings/index",{allListing});
// };
//----------Index Route-------------------------Explain this laterrr 
module.exports.index = async (req, res) => {

  const category = req.query.category;
  const search = req.query.search;

  let query = {};   // empty filter = show all

  // 🔍 SEARCH (by city)
  if (search) {
    query.location = new RegExp(search, "i");//RegExp = ignore letters and search what is type not spific

  }

  // 🏷 CATEGORY
  if (category) {
    query.categories = { $in: [category] };
  }

  const allListing = await Listing.find(query);

  res.render("listings/index", {
    allListing,
    activeCategory: category
  });
};



//----------New Form--------------------------
module.exports.renderNewForm =(req, res) => {
  res.render("listings/new");
};

//Show Route
module.exports.showLisiting = async (req, res) => {
  const { id } = req.params;

  const listing = await Listing.findById(id)
  .populate({path: "reviews",populate:{path:"author"}})//To show author in review
  .populate("owner");

  if (!listing) {
    req.flash("error","Lisitng does not Exist");
    return res.redirect("/listings");
  }

 // 🔑 other listings from SAME CITY (exclude current one)
 const cityListings = await Listing.find({
 location: listing.location,
 _id: { $ne: listing._id }
 });

//   console.log(listing);
  res.render("listings/show", { listing,cityListings });
}

module.exports.tripPlanner = async (req, res) => {
  const { id } = req.params;
  const listing = await Listing.findById(id).populate("owner");

  if (!listing) {
    req.flash("error","Lisitng does not Exist");
    return res.redirect("/listings");
  }

  const plan = generateTripPlan(listing, req.body.trip || {});
  res.render("listings/tripPlanner", { plan });
};

module.exports.renderTripPlannerForm = async (req, res) => {
  const { id } = req.params;
  const listing = await Listing.findById(id).populate("owner");

  if (!listing) {
    req.flash("error","Lisitng does not Exist");
    return res.redirect("/listings");
  }

  res.render("listings/tripPlannerForm", { listing });
};

module.exports.renderPackingChecklistForm = async (req, res) => {
  const { id } = req.params;
  const listing = await Listing.findById(id);

  if (!listing) {
    req.flash("error","Lisitng does not Exist");
    return res.redirect("/listings");
  }

  res.render("listings/packingChecklistForm", { listing });
};

module.exports.packingChecklist = async (req, res) => {
  const { id } = req.params;
  const listing = await Listing.findById(id);

  if (!listing) {
    req.flash("error","Lisitng does not Exist");
    return res.redirect("/listings");
  }

  const checklist = generatePackingChecklist(listing, req.body.checklist || {});
  res.render("listings/packingChecklist", { checklist });
};

//Create Post
module.exports.CreatePost =async (req,res,next)=>{
  console.log("✅ CREATE POST HIT");/////////////////////////

     const listingData = req.body.listing;
     //Step 2 -Validate After fxing shape
    // let result = listingSchema.validate({ listing: listingData });
    // if(result.error){
    //     throw new ExpressError(400,result.error)
    // }

   // 🔍 get coordinates
    let response;
    try {
      response = await axios.get(
        `https://nominatim.openstreetmap.org/search?q=${listingData.location},${listingData.country}&format=json`,
        {
          headers: { "User-Agent": "StaySphere" }, // Nominatim requires User-Agent
        }
      );
    } catch (e) {
      console.log("Geocoding error:", e);
      response = { data: [] }; // Fallback to avoid crash
    }

    const newListing = new Listing(listingData);


    ////Save the image
    if (req.file) { 
    newListing.image = {
    url: req.file.path,
    filename: req.file.filename
    };
    }
    
  // ✅ real location
  // Default to [0,0] if geocoding fails
  const geometry = response.data && response.data.length > 0
  ? { type: "Point", coordinates: [response.data[0].lon, response.data[0].lat] }
  : { type: "Point", coordinates: [0, 0] }; 

  newListing.geometry = geometry;

  // image
  if (req.file) {
    newListing.image = {
      url: req.file.path,
      filename: req.file.filename
    };
  }

  newListing.owner = req.user._id;
  await newListing.save();



    req.flash("success","New Listing Created!!");
    res.redirect("/listings");

    

};

//Edit - the existing data
module.exports.EditForm =async (req,res)=>{
    let {id} =req.params;
    let listing = await Listing.findById(id);
    if (!listing) {
    req.flash("error", "Listing does not exist!");
    return res.redirect("/listings");
    }

    let originaImage = listing.image.url;//Image showing in edit form
    originaImage =  originaImage.replace("/upload","/upload/,w_250");
    res.render("listings/edit",{listing,originaImage})
};

//Update 
module.exports.Update = async(req,res)=>{
    let {id} = req.params;
    let listing = await Listing.findByIdAndUpdate(
        id,{ ...req.body.listing },{ new: true });
    
    if(req.file){///Used if to check if image is uploaded for not
    let url = req.file.path;///To save the imagee
    let filename = req.file.filename;
    listing.image = {url,filename};
    await listing.save();
    }

    req.flash("success","Listing Updated!!");
    res.redirect(`/listings/${id}`);
};

//Delete
module.exports.Delete = async(req,res)=>{
    let {id}=req.params;
    let deleted = await Listing.findByIdAndDelete(id)
    console.log(deleted);
    req.flash("success","Listing Deleted!!");
    res.redirect("/listings")
};
