const express = require("express");

const Workout = require("../models/Workout");
const User = require("../models/User");

const {
  authenticate,
  authorizeRoles,
} = require("../middleware/authMiddleware");

const router = express.Router();

/*
========================================
CREATE WORKOUT PLAN
========================================
*/
router.post(
  "/workouts",
  authenticate,
  authorizeRoles("Trainer"),
  async (req, res) => {
    try {
      const {
        memberId,
        title,
        description,
        exercises,
        schedule,
        difficultyLevel,
        notes,
      } = req.body;

      // Validation
      if (!memberId || !title) {
        return res.status(400).json({
          success: false,
          message: "Member ID and title are required",
        });
      }

      // Check member
      const member = await User.findById(memberId);

      if (!member || member.role !== "Member") {
        return res.status(404).json({
          success: false,
          message: "Member not found",
        });
      }

      // Assign trainer
      member.assignedTrainer = req.user._id;
      await member.save();

      // Create workout
      const workout = await Workout.create({
        trainer: req.user._id,
        member: member._id,
        title,
        description,
        exercises,
        schedule,
        difficultyLevel,
        notes,
      });

      res.status(201).json({
        success: true,
        message: "Workout created successfully",
        workout,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Could not create workout",
        error: error.message,
      });
    }
  }
);

/*
========================================
GET WORKOUTS
========================================
*/
router.get(
  "/workouts",
  authenticate,
  async (req, res) => {
    try {
      const page = Number(req.query.page) || 1;
      const limit = Number(req.query.limit) || 10;

      let query = {};

      // Role-based filtering
      if (req.user.role === "Trainer") {
        query = { trainer: req.user._id };
      } else if (req.user.role === "Member") {
        query = { member: req.user._id };
      }

      const workouts = await Workout.find(query)
        .populate("trainer", "name email")
        .populate("member", "name email")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit);

      res.json({
        success: true,
        currentPage: page,
        total: workouts.length,
        workouts,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Could not fetch workouts",
        error: error.message,
      });
    }
  }
);

/*
========================================
UPDATE WORKOUT
========================================
*/
router.patch(
  "/workouts/:workoutId",
  authenticate,
  authorizeRoles("Trainer"),
  async (req, res) => {
    try {
      const workout = await Workout.findOne({
        _id: req.params.workoutId,
        trainer: req.user._id,
      });

      if (!workout) {
        return res.status(404).json({
          success: false,
          message: "Workout not found",
        });
      }

      const allowedUpdates = [
        "title",
        "description",
        "exercises",
        "schedule",
        "difficultyLevel",
        "status",
        "notes",
      ];

      allowedUpdates.forEach((field) => {
        if (req.body[field] !== undefined) {
          workout[field] = req.body[field];
        }
      });

      await workout.save();

      res.json({
        success: true,
        message: "Workout updated successfully",
        workout,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Could not update workout",
        error: error.message,
      });
    }
  }
);

/*
========================================
DELETE WORKOUT
========================================
*/
router.delete(
  "/workouts/:workoutId",
  authenticate,
  authorizeRoles("Trainer", "Admin"),
  async (req, res) => {
    try {
      const workout = await Workout.findById(
        req.params.workoutId
      );

      if (!workout) {
        return res.status(404).json({
          success: false,
          message: "Workout not found",
        });
      }

      // Trainer ownership check
      if (
        req.user.role === "Trainer" &&
        workout.trainer.toString() !== req.user._id.toString()
      ) {
        return res.status(403).json({
          success: false,
          message: "Access denied",
        });
      }

      await workout.deleteOne();

      res.json({
        success: true,
        message: "Workout deleted successfully",
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Could not delete workout",
        error: error.message,
      });
    }
  }
);

/*
========================================
TRAINER ASSIGNED MEMBERS
========================================
*/
router.get(
  "/assigned-members",
  authenticate,
  authorizeRoles("Trainer"),
  async (req, res) => {
    try {
      const members = await User.find({
        assignedTrainer: req.user._id,
        role: "Member",
      }).select("-password");

      res.json({
        success: true,
        totalMembers: members.length,
        members,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch assigned members",
        error: error.message,
      });
    }
  }
);

/*
========================================
TRAINER ANALYTICS
========================================
*/
router.get(
  "/analytics",
  authenticate,
  authorizeRoles("Trainer"),
  async (req, res) => {
    try {
      const report = await Workout.aggregate([
        {
          $match: {
            trainer: req.user._id,
          },
        },
        {
          $group: {
            _id: "$status",
            totalWorkouts: {
              $sum: 1,
            },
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
        message: "Failed to generate analytics",
        error: error.message,
      });
    }
  }
);

module.exports = router;