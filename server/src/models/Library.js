const mongoose = require('mongoose');

const librarySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Library name is required'],
      trim: true,
      maxlength: [150, 'Library name cannot exceed 150 characters'],
    },
    school: {
      type: String,
      required: [true, 'School name is required'],
      trim: true,
      maxlength: [150, 'School name cannot exceed 150 characters'],
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Library', librarySchema);
