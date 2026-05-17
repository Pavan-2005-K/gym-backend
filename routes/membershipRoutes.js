const express = require("express");

const Membership = require("../models/Membership");
const User = require("../models/User");

const {
  authenticate,
  authorizeRoles,
} = require("../middleware/authMiddleware");

const router = express.Router();

/*
========================================
MEMBERSHIP PLANS
========================================
*/
const membershipPlans = {
  Basic: {
    duration: 30,
    price: 1000,
    features: ["Gym Access", "Locker Facility"],
  },

  Standard: {
    duration: 90,
    price: 2500,
    features: [
      "Gym Access",
      "Locker Facility",
      "Cardio Training",
    ],
  },

  Premium: {
    duration: 365,
    price: 8000,
    features: [
      "Gym Access",
      "Locker Facility",
      "Personal Trainer",
      "Diet Plan",
    ],
  },
};

/*
========================================
SUBSCRIBE MEMBERSHIP
========================================
*/
router.post(
  "/subscribe",
  authenticate,
  authorizeRoles("Member"),
  async (req, res) => {
    try {
      const { planName } = req.body;

      // Validate plan
      if (!membershipPlans[planName]) {
        return res.status(400).json({
          success: false,
          message: "Invalid membership plan",
        });
      }

      const selectedPlan = membershipPlans[planName];

      const startDate = new Date();

      const expiryDate = new Date();
      expiryDate.setDate(
        expiryDate.getDate() + selectedPlan.duration
      );

      // Check existing membership
      let membership = await Membership.findOne({
        member: req.user._id,
      });

      if (membership) {
        membership.planName = planName;
        membership.price = {
          amount: selectedPlan.price,
          currency: "INR",
        };
        membership.duration = selectedPlan.duration;
        membership.features = selectedPlan.features;
        membership.startDate = startDate;
        membership.expiryDate = expiryDate;
        membership.status = "Active";

        await membership.save();
      } else {
        membership = await Membership.create({
          member: req.user._id,
          planName,
          price: {
            amount: selectedPlan.price,
            currency: "INR",
          },
          duration: selectedPlan.duration,
          features: selectedPlan.features,
          startDate,
          expiryDate,
          status: "Active",
        });
      }

      // Link membership to user
      await User.findByIdAndUpdate(req.user._id, {
        membership: membership._id,
      });

      res.status(201).json({
        success: true,
        message: "Membership subscribed successfully",
        membership,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Subscription failed",
        error: error.message,
      });
    }
  }
);

/*
========================================
RENEW MEMBERSHIP
========================================
*/
router.post(
  "/renew",
  authenticate,
  authorizeRoles("Member"),
  async (req, res) => {
    try {
      const membership = await Membership.findOne({
        member: req.user._id,
      });

      if (!membership) {
        return res.status(404).json({
          success: false,
          message: "Membership not found",
        });
      }

      const currentExpiry = new Date(membership.expiryDate);

      currentExpiry.setDate(
        currentExpiry.getDate() + membership.duration
      );

      membership.expiryDate = currentExpiry;
      membership.status = "Active";

      await membership.save();

      res.json({
        success: true,
        message: "Membership renewed successfully",
        membership,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Renewal failed",
        error: error.message,
      });
    }
  }
);

/*
========================================
CANCEL MEMBERSHIP
========================================
*/
router.patch(
  "/cancel",
  authenticate,
  authorizeRoles("Member"),
  async (req, res) => {
    try {
      const membership = await Membership.findOne({
        member: req.user._id,
      });

      if (!membership) {
        return res.status(404).json({
          success: false,
          message: "Membership not found",
        });
      }

      membership.status = "Cancelled";

      await membership.save();

      res.json({
        success: true,
        message: "Membership cancelled successfully",
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Cancellation failed",
        error: error.message,
      });
    }
  }
);

/*
========================================
GET MY MEMBERSHIP
========================================
*/
router.get(
  "/me",
  authenticate,
  authorizeRoles("Member"),
  async (req, res) => {
    try {
      const membership = await Membership.findOne({
        member: req.user._id,
      });

      if (!membership) {
        return res.status(404).json({
          success: false,
          message: "No membership found",
        });
      }

      // Auto-expiry update
      if (
        membership.expiryDate < new Date() &&
        membership.status === "Active"
      ) {
        membership.status = "Expired";
        await membership.save();
      }

      res.json({
        success: true,
        membership,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch membership",
        error: error.message,
      });
    }
  }
);

/*
========================================
ADMIN - GET ALL MEMBERSHIPS
========================================
*/
router.get(
  "/",
  authenticate,
  authorizeRoles("Admin"),
  async (req, res) => {
    try {
      const page = Number(req.query.page) || 1;
      const limit = Number(req.query.limit) || 10;

      const memberships = await Membership.find()
        .populate("member", "name email role")
        .skip((page - 1) * limit)
        .limit(limit);

      const totalMemberships =
        await Membership.countDocuments();

      res.json({
        success: true,
        totalMemberships,
        currentPage: page,
        memberships,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch memberships",
        error: error.message,
      });
    }
  }
);

/*
========================================
GET USER MEMBERSHIP
========================================
*/
router.get(
  "/:userId",
  authenticate,
  authorizeRoles("Admin", "Trainer"),
  async (req, res) => {
    try {
      const membership = await Membership.findOne({
        member: req.params.userId,
      }).populate("member", "name email role");

      if (!membership) {
        return res.status(404).json({
          success: false,
          message: "Membership not found",
        });
      }

      res.json({
        success: true,
        membership,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch membership",
        error: error.message,
      });
    }
  }
);

/*
========================================
ADMIN ANALYTICS
========================================
*/
router.get(
  "/analytics/report",
  authenticate,
  authorizeRoles("Admin"),
  async (req, res) => {
    try {
      const report = await Membership.aggregate([
        {
          $group: {
            _id: "$status",
            totalMembers: { $sum: 1 },
          },
        },
      ]);

      res.json({
        success: true,
        report,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to generate report",
        error: error.message,
      });
    }
  }
);

module.exports = router;