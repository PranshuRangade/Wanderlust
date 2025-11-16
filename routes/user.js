const express=require("express");
const router=express.Router();
const wrapAsync = require("../utils/wrapAsync.js");
const passport=require("passport");
const { saveRedirectUrl } = require("../middleware.js");
const { signUp, renderSignInForm, renderLoginForm, login, logout } = require("../controllers/users.js");

router
     .route("/signup")
     .get(renderSignInForm)
     .post(wrapAsync(signUp));

router
     .route("/login")
     .get(renderLoginForm)
     .post(
      saveRedirectUrl,
      passport.authenticate('local', { 
        failureRedirect: '/login', 
        failureFlash: true,
     }),
     login
);

router.get("/logout",logout);

module.exports=router;