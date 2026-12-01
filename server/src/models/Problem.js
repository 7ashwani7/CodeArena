import mongoose from 'mongoose';

const exampleSchema = new mongoose.Schema(
  {
    input: { type: String, required: true, trim: true },
    output: { type: String, required: true, trim: true },
    explanation: { type: String, default: '', trim: true }
  },
  { _id: false }
);

const judgeTestCaseSchema = new mongoose.Schema(
  {
    input: { type: String, required: true },
    expectedOutput: { type: String, required: true },
    isHidden: { type: Boolean, default: true }
  },
  { _id: false }
);

const problemSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Problem title is required'],
      trim: true,
      maxlength: [200, 'Title cannot exceed 200 characters']
    },
    slug: {
      type: String,
      required: [true, 'Problem slug is required'],
      unique: true,
      trim: true,
      lowercase: true,
      index: true
    },
    description: {
      type: String,
      required: [true, 'Problem description is required']
    },
    inputFormat: {
      type: String,
      default: '',
      trim: true
    },
    outputFormat: {
      type: String,
      default: '',
      trim: true
    },
    explanation: {
      type: String,
      default: '',
      trim: true
    },
    difficulty: {
      type: String,
      required: [true, 'Problem difficulty is required'],
      enum: {
        values: ['Easy', 'Medium', 'Hard'],
        message: '{VALUE} is not a valid difficulty level'
      },
      index: true
    },
    topics: {
      type: [String],
      default: [],
      index: true
    },
    constraints: {
      type: [String],
      default: []
    },
    examples: {
      type: [exampleSchema],
      default: []
    },
    starterCode: {
      javascript: { type: String, default: '' },
      python: { type: String, default: '' },
      cpp: { type: String, default: '' },
      java: { type: String, default: '' }
    },
    timeLimitMs: {
      type: Number,
      default: 2000,
      min: [250, 'Time limit must be at least 250 ms'],
      max: [15000, 'Time limit cannot exceed 15000 ms']
    },
    memoryLimitMb: {
      type: Number,
      default: 128,
      min: [16, 'Memory limit must be at least 16 MB'],
      max: [512, 'Memory limit cannot exceed 512 MB']
    },
    publicationStatus: {
      type: String,
      enum: {
        values: ['published', 'draft', 'archived'],
        message: '{VALUE} is not a valid publication status'
      },
      default: 'published',
      index: true
    },
    // Private judge test cases: INACCESSIBLE to public API responses by default
    judgeTestCases: {
      type: [judgeTestCaseSchema],
      select: false, // Never included in queries unless explicitly requested via .select('+judgeTestCases')
      default: []
    },
    acceptanceRate: {
      type: Number,
      default: 0,
      min: 0,
      max: 100
    },
    submissionCount: {
      type: Number,
      default: 0,
      min: 0
    },
    acceptedCount: {
      type: Number,
      default: 0,
      min: 0
    }
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        delete ret.judgeTestCases;
        delete ret.__v;
        return ret;
      }
    }
  }
);

// Compound indexes for optimal catalog filtering and sorting
problemSchema.index({ publicationStatus: 1, difficulty: 1 });
problemSchema.index({ publicationStatus: 1, topics: 1 });
problemSchema.index({ publicationStatus: 1, createdAt: -1 });
problemSchema.index({ publicationStatus: 1, title: 1 });
problemSchema.index({ publicationStatus: 1, acceptanceRate: -1, submissionCount: -1 });

// Ensure direct Mongoose deletions clean up orphaned bookmarks and progress records
problemSchema.pre('deleteOne', { document: false, query: true }, async function cleanupRelatedData() {
  const docs = await this.model.find(this.getFilter()).select('_id').lean();
  if (docs.length === 0) return;
  const ids = docs.map((d) => d._id);
  const BookmarkModel = mongoose.models.Bookmark;
  const ProgressModel = mongoose.models.ProblemProgress;
  await Promise.all([
    BookmarkModel ? BookmarkModel.deleteMany({ problemId: { $in: ids } }) : Promise.resolve(),
    ProgressModel ? ProgressModel.deleteMany({ problemId: { $in: ids } }) : Promise.resolve()
  ]);
});

problemSchema.post('findOneAndDelete', async function cleanupDeletedProblem(doc) {
  if (!doc?._id) return;
  const BookmarkModel = mongoose.models.Bookmark;
  const ProgressModel = mongoose.models.ProblemProgress;
  await Promise.all([
    BookmarkModel ? BookmarkModel.deleteMany({ problemId: doc._id }) : Promise.resolve(),
    ProgressModel ? ProgressModel.deleteMany({ problemId: doc._id }) : Promise.resolve()
  ]);
});

export const Problem = mongoose.models.Problem || mongoose.model('Problem', problemSchema);
