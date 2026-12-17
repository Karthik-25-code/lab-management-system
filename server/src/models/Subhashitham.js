const mongoose = require('mongoose');

const subhashithamSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'పద్యం శీర్షిక అవసరం'],
      trim: true,
    },
    padhyam: {
      type: String,
      required: [true, 'పద్యం అవసరం'],
      trim: true,
    },
    meaning: {
      type: String,
      trim: true,
      default: '',
    },
    points: {
      type: Number,
      required: [true, 'పాయింట్లు అవసరం'],
      min: [1, 'పాయింట్లు కనీసం 1 ఉండాలి'],
    },
    bookDetailsId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BookDetails',
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Subhashitham', subhashithamSchema);
