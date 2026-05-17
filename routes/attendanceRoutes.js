const express = require("express");
const Attendance = require("../models/Attendance");
const Membership = require("../models/Membership");

const {
  authenticate,
  authorizeRoles,
} = require("../middleware/authMiddleware");

const router = express.Router();

/*
========================================
MEMBER CHECK-IN
========================================
*/
router.post(
  "/checkin",
  authenticate,
  authorizeRoles("Member"),
  async (req, res) => {
    try {
      // Check active membership
      const membership = await Membership.findOne({
        member: req.user._id,
        status: "Active",
        expiryDate: { $gte: new Date() },
      });

      if (!membership) {
        return res.status(403).json({
          success: false,
          message: "Membership expired. Cannot mark attendance.",
        });
      }

      // Current date
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      // Prevent duplicate attendance
      const existingAttendance = await Attendance.findOne({
        member: req.user._id,
        date: today,
      });

      if (existingAttendance) {
        return res.status(400).json({
          success: false,
          message: "Attendance already marked today",
        });
      }

      // Create attendance
      const attendance = await Attendance.create({
        member: req.user._id,
        date: today,
        checkInTime: new Date(),
        notes: req.body.notes || "",
      });

      res.status(201).json({
        success: true,
        message: "Check-in successful",
        attendance,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Check-in failed",
        error: error.message,
      });
    }
  }
);

/*
========================================
MEMBER CHECK-OUT
========================================
*/
router.put(
  "/checkout",
  authenticate,
  authorizeRoles("Member"),
  async (req, res) => {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const attendance = await Attendance.findOne({
        member: req.user._id,
        date: today,
      });

      if (!attendance) {
        return res.status(404).json({
          success: false,
          message: "No check-in found for today",
        });
      }

      attendance.checkOutTime = new Date();

      await attendance.save();

      res.json({
        success: true,
        message: "Check-out successful",
        attendance,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Check-out failed",
        error: error.message,
      });
    }
  }
);

/*
========================================
MEMBER ATTENDANCE HISTORY
========================================
*/
router.get(
  "/me",
  authenticate,
  async (req, res) => {
    try {
      const page = Number(req.query.page) || 1;
      const limit = Number(req.query.limit) || 10;

      const attendance = await Attendance.find({
        member: req.user._id,
      })
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit);

      res.json({
        success: true,
        currentPage: page,
        attendance,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Could not fetch attendance history",
        error: error.message,
      });
    }
  }
);

/*
========================================
ADMIN - ALL ATTENDANCE
========================================
*/
router.get(
  "/",
  authenticate,
  authorizeRoles("Admin"),
  async (req, res) => {
    try {
      const attendance = await Attendance.find()
        .populate("member", "name email role")
        .sort({ createdAt: -1 });

      res.json({
        success: true,
        total: attendance.length,
        attendance,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Could not fetch attendance",
        error: error.message,
      });
    }
  }
);

/*
========================================
MONTHLY ATTENDANCE REPORT
========================================
*/
router.get(
  "/report/monthly",
  authenticate,
  authorizeRoles("Admin"),
  async (req, res) => {
    try {
      const report = await Attendance.aggregate([
        {
          $group: {
            _id: {
              month: { $month: "$date" },
              year: { $year: "$date" },
            },
            totalAttendance: { $sum: 1 },
          },
        },
        {
          $sort: {
            "_id.year": -1,
            "_id.month": -1,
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

/*
========================================
ACTIVE MEMBERS TODAY
========================================
*/
router.get(
  "/active-members",
  authenticate,
  authorizeRoles("Admin", "Trainer"),
  async (req, res) => {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const activeMembers = await Attendance.find({
        date: today,
      }).populate("member", "name email");

      res.json({
        success: true,
        totalActiveMembers: activeMembers.length,
        activeMembers,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch active members",
        error: error.message,
      });
    }
  }
);

module.exports = router;