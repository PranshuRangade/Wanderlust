const express=require("express");
const router=express.Router();
const wrapAsync=require("../utils/wrapAsync.js");
const {isLoggedIn,isOwner,validateListing}=require("../middleware.js");
const {index,renderNewForm, showListing, createListing, editListing, updateListing, destroyListing}=require("../controllers/listings.js");
const multer  = require('multer');
const {storage}=require("../cloudConfig.js");
const upload = multer({ storage });

router
    .route("/")
.get(wrapAsync(index))
.post(
    isLoggedIn,
    upload.single('listing[image]'),
     validateListing,
    wrapAsync(createListing)
);

//New Route

router.get("/new",isLoggedIn,renderNewForm);

router
     .route("/:id")
.get(wrapAsync(showListing))
.patch(
    isLoggedIn,
    isOwner,
     upload.single('listing[image]'),
    validateListing,
    wrapAsync(updateListing))
.delete(
    isLoggedIn,
    isOwner,
    wrapAsync(destroyListing));

//EDIT ROUTE

router.get("/:id/edit",isLoggedIn,isOwner,wrapAsync(editListing));

module.exports=router;