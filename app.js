require("dotenv").config();//Access ENV file

const express = require("express");
const app = express();
const mongoose = require("mongoose");
const path = require("path");
const methodOverride = require("method-override");
const ejsMate=require("ejs-mate");
const ExpressError = require("./utils/ExpressError.js");
const session = require("express-session");
const MongoStore = require('connect-mongo');
const flash = require("connect-flash");
const passport = require("passport");
const LocalStrategy = require("passport-local");
const User = require("./models/user.js");

const dbURL = process.env.ATLASDB_URL || "mongodb://127.0.0.1:27017/staysphere";



const listingRoutes = require("./routes/listing.js");
const reviewRoutes = require("./routes/review.js");
const userRoutes = require("./routes/user.js");
const bookingRoutes = require("./routes/booking.js");
const groupTripRoutes = require("./routes/groupTrip.js");


// main().then(()=>console.log("connected to db"))
// .catch((err)=>console.log(err))

app.set("view engine","ejs");
app.set("views",path.join(__dirname,"views"));
app.use(express.urlencoded({extended:true}));
app.use(methodOverride("_method"));
app.engine('ejs',ejsMate);
app.use(express.static(path.join(__dirname,"/public")));


////To access the sessions 
const sessionOption = {
    secret:process.env.SECRET || "dev-secret-change-me",
    resave:false,
    saveUninitialized:false,
    cookie:{
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",         
        expires: Date.now() + 7 * 24 * 60 * 60 * 1000,
        maxAge:7 * 24 * 60 * 60 * 1000,
    }
}


// app.get("/",(req,res)=>{
//     res.send("Home page")
// })

app.set("trust proxy", 1);

passport.use(new LocalStrategy(User.authenticate()));

passport.serializeUser(User.serializeUser());
passport.deserializeUser(User.deserializeUser());

function configureApp(store) {
    sessionOption.store = store;

    app.use(session(sessionOption));
    app.use(flash());

    //Use of Passport
    app.use(passport.initialize());
    app.use(passport.session());

    ///Use to use flash in many other ejs filess---------Local Middleware ----------------
    app.use((req,res,next)=>{
        res.locals.success = req.flash("success"); ///error of success
        res.locals.error = req.flash("error"); ///Flash of error
        res.locals.currUser = req.user; ///Store the user when loggin
        next();
    });///------------------------------------------------------------------------------

    //Routess Shiftsss -----------------------------------------------------
    app.use("/listings", listingRoutes);
    app.use("/listings/:id/reviews",reviewRoutes)
    app.use("/bookings", bookingRoutes);
    app.use("/group-trips", groupTripRoutes);
    app.use("/",userRoutes);
    app.use("/", (req, res)=>{
        res.redirect("/listings");
    })

    //-----------------------------------------------------------------------

    app.use( (req, res, next) => {
        next(new ExpressError(404, "Page not Found"));
    });

    //Error Handling
    app.use((err,req,res,next)=>{
        let {status=500,message="Somthing went wrong"} = err;
        res.status(status).render("error.ejs",{message})
    });
}


async function main() {
    try {
        if (!process.env.ATLASDB_URL) {
            console.warn("ATLASDB_URL is not set. Using local MongoDB:", dbURL);
        }

        await mongoose.connect(dbURL, {
            serverSelectionTimeoutMS: 10000,
        });
        console.log("connected to db");

        ///Connect mongooo 
        const store =  MongoStore.create({
            client: mongoose.connection.getClient(),
            crypto:{
                secret:process.env.SECRET || "dev-secret-change-me"
            },
            touchAfter: 24* 3600,///to validate the user for 24 hrs
        });

        store.on("error",(err)=>{
            console.log("ERROR in MONGO session store",err)
        });

        configureApp(store);

        // app.listen(8011, () => {
        //     console.log("Server is Running");
        // });

        const PORT = process.env.PORT || 8011;
        app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
        });

    } catch (err) {
        console.error("Could not connect to MongoDB.");
        console.error("Check your ATLASDB_URL in .env, internet connection, and Atlas Network Access IP whitelist.");
        console.error(err.message);
        process.exit(1);
    }
}

main();
// async function main() {
//     await mongoose.connect(dbURL);
// }

// main().then(()=>console.log("connected to db"))
// .catch((err)=>console.log(err))

// app.listen(8011,()=>{
//     console.log("Server is Running")
// });

// main().then(()=>console.log("connected to db"))
// .catch((err)=>console.log(err))
