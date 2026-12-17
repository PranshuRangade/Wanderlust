const Listing = require("../models/listing.js");
const mbxGeocoding = require("@mapbox/mapbox-sdk/services/geocoding");
const listingCategories = require("../utils/listingCategories.js");
const mapToken = process.env.MAP_TOKEN;
const geocodingClient = mbxGeocoding({ accessToken: mapToken });

module.exports.index = async (req, res) => {
  const requestedCategory = req.query.category;
  const selectedCategory =
    requestedCategory === "Trending" ||
    listingCategories.includes(requestedCategory)
      ? requestedCategory
      : "Trending";
  if (requestedCategory && selectedCategory === "Trending" && requestedCategory !== "Trending") {
    req.flash("error", "Invalid listing category.");
  }

  const searchTerm = typeof req.query.search === "string" ? req.query.search.trim() : "";
  if (searchTerm.length > 100) {
    req.flash("error", "Search must be 100 characters or fewer.");
    return res.redirect("/listings");
  }

  const conditions = [];
  if (selectedCategory !== "Trending") {
    const categoryConditions = [{ category: selectedCategory }];
    if (selectedCategory === "Rooms") {
      categoryConditions.push({ category: { $exists: false } });
    }
    conditions.push({ $or: categoryConditions });
  }

  if (searchTerm) {
    const escapedSearch = searchTerm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const searchRegex = new RegExp(escapedSearch, "i");
    conditions.push({
      $or: ["title", "description", "location", "country"].map((field) => ({
        [field]: searchRegex,
      })),
    });
  }

  const filter = conditions.length ? { $and: conditions } : {};
  const allListings = await Listing.find(filter).sort({ _id: -1 });
  res.render("listings/index.ejs", {
    allListings,
    listingCategories,
    searchTerm,
    selectedCategory,
  });
};

module.exports.renderNewForm = (req, res) => {
  res.render("listings/new.ejs", { listingCategories });
};

module.exports.showListing = async (req, res) => {
  let { id } = req.params;
  const listing = await Listing.findById(id)
    .populate({
      path: "reviews",
      populate: {
        path: "author",
      },
    })
    .populate("owner");
  if (!listing) {
    req.flash("error", "Listing you requested for does not exist!");
    return res.redirect("/listings");
  }

  const coordinates = listing.geometry && listing.geometry.coordinates;
  if (!Array.isArray(coordinates) || coordinates.length !== 2) {
    const response = await geocodingClient
      .forwardGeocode({
        query: `${listing.location}, ${listing.country}`,
        limit: 1,
      })
      .send();

    if (response.body.features.length > 0) {
      listing.geometry = response.body.features[0].geometry;
      await listing.save();
    } else {
      req.flash("error", "Could not find coordinates for this listing location.");
    }
  }

  // console.log(listing);
  res.render("listings/show.ejs", { listing });
};

module.exports.createListing = async (req, res, next) => {
  let response = await geocodingClient
    .forwardGeocode({
      query: req.body.listing.location,
      limit: 1,
    })
    .send();

  if (!response.body.features || response.body.features.length === 0) {
    req.flash("error", "Could not find coordinates for that location!");
    return res.redirect("/listings/new");
  }

  let url = req.file.path;
  let filename = req.file.filename;
  const newListing = new Listing(req.body.listing);
  newListing.owner = req.user._id;
  newListing.image = { url, filename };

  newListing.geometry = response.body.features[0].geometry;

  let savedListing = await newListing.save();
  console.log(savedListing);
  req.flash("success", "New Listing Created!");
  res.redirect("/listings");
};

module.exports.editListing = async (req, res) => {
  let { id } = req.params;
  const listing = await Listing.findById(id);
  if (!listing) {
    req.flash("error", "Listing you requested for does not exist!");
    return res.redirect("/listings");
  }

  let originalImageUrl = listing.image.url;
  originalImageUrl = originalImageUrl.replace("/upload", "/upload/w_250");
  res.render("listings/edit.ejs", { listing, originalImageUrl, listingCategories });
};

module.exports.updateListing = async (req, res) => {
  let { id } = req.params;
  let listing = await Listing.findById(id);
  if (!listing) {
    req.flash("error", "Listing you requested for does not exist!");
    return res.redirect("/listings");
  }

  if (req.body.listing.location !== listing.location) {
    const response = await geocodingClient
      .forwardGeocode({
        query: req.body.listing.location,
        limit: 1,
      })
      .send();

    if (!response.body.features || response.body.features.length === 0) {
      req.flash("error", "Could not find coordinates for that location!");
      return res.redirect(`/listings/${id}/edit`);
    }

    req.body.listing.geometry = response.body.features[0].geometry;
  }

  listing = await Listing.findByIdAndUpdate(id, { ...req.body.listing });

  if (typeof req.file !== "undefined") {
    let url = req.file.path;
    let filename = req.file.filename;
    listing.image = { url, filename };
    await listing.save();
  }

  req.flash("success", "Listing Updated!");
  res.redirect(`/listings/${id}`);
};

module.exports.destroyListing = async (req, res) => {
  let { id } = req.params;
  let deletedListing = await Listing.findByIdAndDelete(id);
  console.log(deletedListing);
  req.flash("success", "Listing Deleted!");
  res.redirect("/listings");
};
