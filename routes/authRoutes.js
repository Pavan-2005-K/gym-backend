const express = require("express");
const jwt = require("jsonwebtoken");
const { body, validationResult } = require("express-validator");

const User = require("../models/User");

const {
  authenticate,
  authorizeRoles,
} = require("../middleware/authMiddleware");

const router = express.Router();

/*
========================================
GENERATE ACCESS TOKEN
========================================
*/
const generateAccessToken = (user) => {
  return jwt.sign(
    {
      userId: user._id,
      role: user.role,
    },
    process.env.JWT_SECRET,
    {
      expiresIn: process.env.JWT_EXPIRES_IN || "1d",
    }
  );
};

/*
========================================
GENERATE REFRESH TOKEN
========================================
*/
const generateRefreshToken = (user) => {
  return jwt.sign(
    {
      userId: user._id,
    },
    process.env.JWT_REFRESH_SECRET,
    {
      expiresIn: "7d",
    }
  );
};

/*
========================================
REGISTER USER
========================================
*/
router.post(
  "/register",
  [
    body("name").notEmpty().withMessage("Name is required"),
    body("email").isEmail().withMessage("Valid email required"),
    body("password")
      .isLength({ min: 6 })
      .withMessage("Password must be at least 6 characters"),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);

      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          errors: errors.array(),
        });
      }

      const {
        name,
        email,
        password,
        phone,
        age,
        gender,
      } = req.body;

      // Existing user check
      const existingUser = await User.findOne({ email });

      if (existingUser) {
        return res.status(409).json({
          success: false,
          message: "Email already registered",
        });
      }

      // Create user
      const user = await User.create({
        name,
        email,
        password,
        phone,
        age,
        gender,
        role: "Member",
      });

      // Tokens
      const accessToken = generateAccessToken(user);
      const refreshToken = generateRefreshToken(user);

      // Save refresh token
      user.refreshToken = refreshToken;
      await user.save();

      res.status(201).json({
        success: true,
        message: "User registered successfully",
        accessToken,
        refreshToken,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
        },
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Registration failed",
        error: error.message,
      });
    }
  }
);

/*
========================================
LOGIN USER
========================================
*/
router.post(
  "/login",
  async (req, res) => {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        return res.status(400).json({
          success: false,
          message: "Email and password are required",
        });
      }

      // Find user
      const user = await User.findOne({ email });

      if (!user) {
        return res.status(401).json({
          success: false,
          message: "Invalid credentials",
        });
      }

      // Check password
      const isMatch = await user.comparePassword(password);

      if (!isMatch) {
        return res.status(401).json({
          success: false,
          message: "Invalid credentials",
        });
      }

      // Blocked user
      if (user.isBlocked) {
        return res.status(403).json({
          success: false,
          message: "Your account has been blocked",
        });
      }

      // Generate tokens
      const accessToken = generateAccessToken(user);
      const refreshToken = generateRefreshToken(user);

      // Save refresh token
      user.refreshToken = refreshToken;
      await user.save();

      res.json({
        success: true,
        message: "Login successful",
        accessToken,
        refreshToken,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
        },
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Login failed",
        error: error.message,
      });
    }
  }
);

/*
========================================
REFRESH ACCESS TOKEN
========================================
*/
router.post("/refresh-token", async (req, res) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return res.status(401).json({
        success: false,
        message: "Refresh token required",
      });
    }

    // Verify refresh token
    const decoded = jwt.verify(
      refreshToken,
      process.env.JWT_REFRESH_SECRET
    );

    const user = await User.findById(decoded.userId);

    if (!user || user.refreshToken !== refreshToken) {
      return res.status(403).json({
        success: false,
        message: "Invalid refresh token",
      });
    }

    const newAccessToken = generateAccessToken(user);

    res.json({
      success: true,
      accessToken: newAccessToken,
    });
  } catch (error) {
    res.status(403).json({
      success: false,
      message: "Refresh token expired",
      error: error.message,
    });
  }
});

/*
========================================
LOGOUT
========================================
*/
router.post(
  "/logout",
  authenticate,
  async (req, res) => {
    try {
      req.user.refreshToken = null;

      await req.user.save();

      res.json({
        success: true,
        message: "Logged out successfully",
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Logout failed",
        error: error.message,
      });
    }
  }
);

/*
========================================
GET PROFILE
========================================
*/
router.get(
  "/profile",
  authenticate,
  async (req, res) => {
    res.json({
      success: true,
      user: req.user,
    });
  }
);

/*
========================================
UPDATE PROFILE
========================================
*/
router.put(
  "/profile",
  authenticate,
  async (req, res) => {
    try {
      const updates = req.body;

      const user = await User.findByIdAndUpdate(
        req.user._id,
        updates,
        {
          new: true,
          runValidators: true,
        }
      ).select("-password");

      res.json({
        success: true,
        message: "Profile updated successfully",
        user,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Profile update failed",
        error: error.message,
      });
    }
  }
);

/*
========================================
ADMIN - GET ALL USERS
========================================
*/
router.get(
  "/users",
  authenticate,
  authorizeRoles("Admin"),
  async (req, res) => {
    try {
      const page = Number(req.query.page) || 1;
      const limit = Number(req.query.limit) || 10;

      const users = await User.find()
        .select("-password")
        .skip((page - 1) * limit)
        .limit(limit);

      const totalUsers = await User.countDocuments();

      res.json({
        success: true,
        currentPage: page,
        totalUsers,
        users,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Could not fetch users",
        error: error.message,
      });
    }
  }
);

/*
========================================
BLOCK USER
========================================
*/
router.patch(
  "/users/:userId/block",
  authenticate,
  authorizeRoles("Admin"),
  async (req, res) => {
    try {
      const user = await User.findById(req.params.userId);

      if (!user) {
        return res.status(404).json({
          success: false,
          message: "User not found",
        });
      }

      user.isBlocked = true;

      await user.save();

      res.json({
        success: true,
        message: "User blocked successfully",
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to block user",
        error: error.message,
      });
    }
  }
);

/*
========================================
UNBLOCK USER
========================================
*/
router.patch(
  "/users/:userId/unblock",
  authenticate,
  authorizeRoles("Admin"),
  async (req, res) => {
    try {
      const user = await User.findById(req.params.userId);

      if (!user) {
        return res.status(404).json({
          success: false,
          message: "User not found",
        });
      }

      user.isBlocked = false;

      await user.save();

      res.json({
        success: true,
        message: "User unblocked successfully",
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to unblock user",
        error: error.message,
      });
    }
  }
);

module.exports = router;