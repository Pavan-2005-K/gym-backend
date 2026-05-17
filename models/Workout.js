const mongoose = require("mongoose");

const workoutSchema = new mongoose.Schema(
  {
    trainer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    member: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      trim: true,
    },

    exercises: [
      {
        name: {
          type: String,
          required: true,
        },

        sets: {
          type: Number,
          default: 3,
        },

        reps: {
          type: Number,
          default: 10,
        },

        duration: {
          type: Number, // in minutes
        },
      },
    ],

    schedule: {
      workoutDate: {
        type: Date,
        required: true,
      },

      startTime: {
        type: String,
      },

      endTime: {
        type: String,
      },
    },

    difficultyLevel: {
      type: String,
      enum: ["Beginner", "Intermediate", "Advanced"],
      default: "Beginner",
    },

    status: {
      type: String,
      enum: ["Pending", "Completed", "Missed"],
      default: "Pending",
    },

    notes: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

// Indexing
workoutSchema.index({ trainer: 1 });
workoutSchema.index({ member: 1 });

module.exports = mongoose.model("Workout", workoutSchema);