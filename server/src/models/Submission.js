import mongoose from 'mongoose';

export const SUBMISSION_VERDICTS = [
  'Pending',
  'Accepted',
  'Wrong Answer',
  'Time Limit Exceeded',
  'Memory Limit Exceeded',
  'Runtime Error',
  'Compilation Error',
  'Internal Error'
];

const submissionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true
    },
    problemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Problem',
      required: [true, 'Problem ID is required'],
      index: true
    },
    language: {
      type: String,
      required: [true, 'Programming language is required'],
      enum: {
        values: ['javascript', 'python', 'cpp', 'java'],
        message: '{VALUE} is not a supported language'
      }
    },
    sourceCode: {
      type: String,
      required: [true, 'Source code is required'],
      maxlength: [65536, 'Source code exceeds maximum allowed length of 64KB']
    },
    status: {
      type: String,
      enum: {
        values: SUBMISSION_VERDICTS,
        message: '{VALUE} is not a valid submission status'
      },
      default: 'Pending',
      index: true
    },
    verdict: {
      type: String,
      enum: {
        values: SUBMISSION_VERDICTS,
        message: '{VALUE} is not a valid submission verdict'
      },
      default: 'Pending',
      index: true
    },
    passedTestCases: {
      type: Number,
      default: 0,
      min: 0
    },
    totalTestCases: {
      type: Number,
      default: 0,
      min: 0
    },
    testCaseCounts: {
      passed: { type: Number, default: 0, min: 0 },
      total: { type: Number, default: 0, min: 0 }
    },
    executionTimeMs: {
      type: Number,
      default: null
    },
    memoryUsageKb: {
      type: Number,
      default: null
    },
    submittedAt: {
      type: Date,
      default: Date.now,
      index: true
    },
    safeErrorDetails: {
      type: String,
      default: null,
      maxlength: [2048, 'Error details exceed maximum length']
    }
  },
  {
    timestamps: true
  }
);

// Keep Phase 10 fields (verdict, passedTestCases, totalTestCases, submittedAt)
// synchronized with legacy fields (status, testCaseCounts, createdAt).
submissionSchema.pre('validate', function syncSubmissionFields() {
  const verdictModified = this.isDirectModified('verdict');
  const statusModified = this.isDirectModified('status');

  if (verdictModified && (!statusModified || this.verdict !== this.status)) {
    this.status = this.verdict;
  } else if (statusModified && !verdictModified) {
    this.verdict = this.status;
  } else if (!this.verdict && this.status) {
    this.verdict = this.status;
  } else if (this.verdict && !this.status) {
    this.status = this.verdict;
  }

  const passedModified = this.isDirectModified('passedTestCases');
  const totalModified = this.isDirectModified('totalTestCases');
  const legacyPassedModified =
    this.isDirectModified('testCaseCounts.passed') || this.isDirectModified('testCaseCounts');
  const legacyTotalModified =
    this.isDirectModified('testCaseCounts.total') || this.isDirectModified('testCaseCounts');

  if (!this.testCaseCounts) {
    this.testCaseCounts = { passed: 0, total: 0 };
  }

  if (passedModified && !legacyPassedModified) {
    this.testCaseCounts.passed = this.passedTestCases ?? 0;
  } else if (legacyPassedModified && !passedModified) {
    this.passedTestCases = this.testCaseCounts.passed ?? 0;
  }

  if (totalModified && !legacyTotalModified) {
    this.testCaseCounts.total = this.totalTestCases ?? 0;
  } else if (legacyTotalModified && !totalModified) {
    this.totalTestCases = this.testCaseCounts.total ?? 0;
  }

  if (!this.submittedAt) {
    this.submittedAt = this.createdAt || new Date();
  }
});

// Compound indexes for user problem submission history, filtering, and analytics
submissionSchema.index({ userId: 1, problemId: 1, createdAt: -1 });
submissionSchema.index({ userId: 1, createdAt: -1 });
submissionSchema.index({ userId: 1, status: 1, createdAt: -1 });
submissionSchema.index({ userId: 1, verdict: 1, submittedAt: -1 });
submissionSchema.index({ userId: 1, language: 1, createdAt: -1 });
submissionSchema.index({ problemId: 1, status: 1 });
submissionSchema.index({ createdAt: -1 });
submissionSchema.index({ submittedAt: -1, createdAt: -1 });
submissionSchema.index({ status: 1, createdAt: -1 });

export const Submission =
  mongoose.models.Submission || mongoose.model('Submission', submissionSchema);
