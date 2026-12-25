const mongoose = require('mongoose');

const dictionaryWordSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    word: {
      type: String,
      required: [true, 'Word is required'],
      trim: true,
      lowercase: true,
    },
    meaning: {
      type: String,
      required: [true, 'Meaning is required'],
      trim: true,
    },
    partOfSpeech: {
      type: String,
      required: [true, 'Part of speech is required'],
      trim: true,
      lowercase: true,
    },
    synonyms: [
      {
        type: String,
        trim: true,
        lowercase: true,
      },
    ],
    antonyms: [
      {
        type: String,
        trim: true,
        lowercase: true,
      },
    ],
    phonetic: {
      type: String,
      trim: true,
      default: '',
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    lastQuizScore: {
      type: Number,
      default: 0,
      min: 0,
      max: 3,
    },
  },
  {
    timestamps: true,
  }
);

dictionaryWordSchema.index({ userId: 1, word: 1 }, { unique: true });

module.exports = mongoose.model('DictionaryWord', dictionaryWordSchema);
