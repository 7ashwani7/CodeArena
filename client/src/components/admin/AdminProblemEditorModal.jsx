import { useState } from 'react';
import { Plus, Eye, Code2, Lock, Sparkles, RefreshCw } from 'lucide-react';
import { Modal } from '../common/Modal/Modal';
import { Button } from '../common/Button/Button';
import { Input } from '../common/Input/Input';
import { Select } from '../common/Select/Select';
import styles from '../../pages/AdminPage/AdminPage.module.css';

const DIFFICULTY_OPTIONS = [
  { value: 'Easy', label: 'Easy' },
  { value: 'Medium', label: 'Medium' },
  { value: 'Hard', label: 'Hard' }
];

const STATUS_OPTIONS = [
  { value: 'published', label: 'Published' },
  { value: 'draft', label: 'Draft' },
  { value: 'archived', label: 'Archived' }
];

export const STARTER_CODE_LANGUAGES = [
  { id: 'javascript', label: 'JavaScript' },
  { id: 'python', label: 'Python 3' },
  { id: 'cpp', label: 'C++' },
  { id: 'java', label: 'Java' }
];

export function slugifyTitle(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Comprehensive Problem Creation & Editing Modal (Phase 14).
 * Covers all metadata, statement formats, resource limits, starter code, examples, and judge test cases.
 */
export function AdminProblemEditorModal({
  isOpen,
  onClose,
  editingProblemId,
  formData,
  setFormData,
  availableTopics,
  formError,
  formSubmitting,
  onSubmit,
  onNotifyError
}) {
  const [activeCodeLang, setActiveCodeLang] = useState('javascript');
  const [previewSampleCases, setPreviewSampleCases] = useState(false);

  const handleClose = () => {
    if (formSubmitting) return;
    setPreviewSampleCases(false);
    setActiveCodeLang('javascript');
    onClose();
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => {
      const updated = { ...prev, [name]: value };
      if (name === 'title' && !editingProblemId) {
        updated.slug = slugifyTitle(value);
      }
      return updated;
    });
  };

  const handleSyncSlugFromTitle = () => {
    const nextSlug = slugifyTitle(formData.title);
    if (nextSlug) {
      setFormData((prev) => ({ ...prev, slug: nextSlug }));
    }
  };

  const handleToggleFormTopic = (topicName) => {
    const existing = formData.topics
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const hasTopic = existing.includes(topicName);
    const nextTopics = hasTopic
      ? existing.filter((t) => t !== topicName)
      : [...existing, topicName];
    setFormData((prev) => ({ ...prev, topics: nextTopics.join(', ') }));
  };

  const handleStarterCodeChange = (lang, value) => {
    setFormData((prev) => ({
      ...prev,
      starterCode: {
        ...prev.starterCode,
        [lang]: value
      }
    }));
  };

  const handleExampleChange = (index, field, value) => {
    setFormData((prev) => {
      const updatedExamples = [...prev.examples];
      updatedExamples[index] = { ...updatedExamples[index], [field]: value };
      return { ...prev, examples: updatedExamples };
    });
  };

  const handleAddExample = () => {
    setFormData((prev) => ({
      ...prev,
      examples: [...prev.examples, { input: '', output: '', explanation: '' }]
    }));
  };

  const handleRemoveExample = (index) => {
    if (formData.examples.length <= 1) {
      onNotifyError?.('Problem must contain at least one example');
      return;
    }
    setFormData((prev) => ({
      ...prev,
      examples: prev.examples.filter((_, i) => i !== index)
    }));
  };

  const handleTestCaseChange = (index, field, value) => {
    setFormData((prev) => {
      const updated = [...prev.judgeTestCases];
      updated[index] = { ...updated[index], [field]: value };
      return { ...prev, judgeTestCases: updated };
    });
  };

  const handleAddTestCase = (isHidden = true) => {
    setPreviewSampleCases(false);
    setFormData((prev) => ({
      ...prev,
      judgeTestCases: [
        ...prev.judgeTestCases,
        { input: '', expectedOutput: '', isHidden }
      ]
    }));
  };

  const handleRemoveTestCase = (index) => {
    if (formData.judgeTestCases.length <= 1) {
      onNotifyError?.('Problem must contain at least one test case');
      return;
    }
    setFormData((prev) => ({
      ...prev,
      judgeTestCases: prev.judgeTestCases.filter((_, i) => i !== index)
    }));
  };

  const sampleTestCases = (formData.judgeTestCases || []).filter((tc) => !tc.isHidden);
  const hiddenCount = (formData.judgeTestCases || []).filter((tc) => tc.isHidden !== false).length;

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={editingProblemId ? 'Edit Problem' : 'Create New Problem'}
      maxWidth="880px"
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', width: '100%' }}>
          <Button
            variant="outline"
            type="button"
            onClick={handleClose}
            disabled={formSubmitting}
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            type="submit"
            form="problem-admin-form"
            loading={formSubmitting}
          >
            {editingProblemId ? 'Update Problem' : 'Save Problem'}
          </Button>
        </div>
      }
    >
      <form id="problem-admin-form" onSubmit={onSubmit} className={styles.formGrid}>
        {formError && (
          <div role="alert" className={styles.formErrorBanner}>
            {formError}
          </div>
        )}

        {/* Title & Slug */}
        <div className={styles.formRow2}>
          <Input
            label="Title *"
            name="title"
            value={formData.title}
            onChange={handleInputChange}
            placeholder="e.g. Binary Target Search"
            required
          />
          <div className={styles.slugFieldWrap}>
            <Input
              label="Unique Slug *"
              name="slug"
              value={formData.slug}
              onChange={handleInputChange}
              placeholder="e.g. binary-target-search"
              helperText="Lowercase alphanumeric with hyphens"
              required
            />
            <button
              type="button"
              className={styles.syncSlugBtn}
              onClick={handleSyncSlugFromTitle}
              title="Generate slug from title"
            >
              <RefreshCw size={11} />
              Sync
            </button>
          </div>
        </div>

        {/* Difficulty & Publication Status */}
        <div className={styles.formRow2}>
          <Select
            label="Difficulty *"
            name="difficulty"
            options={DIFFICULTY_OPTIONS}
            value={formData.difficulty}
            onChange={handleInputChange}
          />
          <Select
            label="Publication Status *"
            name="publicationStatus"
            options={STATUS_OPTIONS}
            value={formData.publicationStatus}
            onChange={handleInputChange}
          />
        </div>

        {/* Execution Resource Limits */}
        <div className={styles.formRow2}>
          <Input
            label="Time Limit (ms) *"
            name="timeLimitMs"
            type="number"
            min={250}
            max={15000}
            step={50}
            value={formData.timeLimitMs}
            onChange={handleInputChange}
            helperText="250 – 15000 ms (e.g. 2000 ms = 2.0s)"
            required
          />
          <Input
            label="Memory Limit (MB) *"
            name="memoryLimitMb"
            type="number"
            min={16}
            max={512}
            step={16}
            value={formData.memoryLimitMb}
            onChange={handleInputChange}
            helperText="16 – 512 MB (default 128 MB)"
            required
          />
        </div>

        {/* Topics */}
        <div>
          <Input
            label="Topics / Categories (comma-separated)"
            name="topics"
            value={formData.topics}
            onChange={handleInputChange}
            placeholder="e.g. Binary Search, Arrays & Hashing"
          />
          <div className={styles.topicPicker} aria-label="Quick topic tags">
            {availableTopics.map((topicName) => {
              const selectedList = formData.topics
                .split(',')
                .map((t) => t.trim())
                .filter(Boolean);
              const isSelected = selectedList.includes(topicName);
              return (
                <button
                  key={topicName}
                  type="button"
                  className={`${styles.topicChip} ${isSelected ? styles.topicChipActive : ''}`}
                  onClick={() => handleToggleFormTopic(topicName)}
                >
                  {isSelected ? `✓ ${topicName}` : `+ ${topicName}`}
                </button>
              );
            })}
          </div>
        </div>

        {/* Description */}
        <div className={styles.formGroup}>
          <label htmlFor="admin-problem-description" className={styles.label}>
            Problem Statement / Description *
          </label>
          <textarea
            id="admin-problem-description"
            name="description"
            className={styles.textarea}
            style={{ minHeight: '110px' }}
            value={formData.description}
            onChange={handleInputChange}
            placeholder="Describe the algorithm challenge, inputs, and expected return value..."
            required
          />
        </div>

        {/* Input Format & Output Format */}
        <div className={styles.formRow2}>
          <div className={styles.formGroup}>
            <label htmlFor="admin-problem-input-format" className={styles.label}>
              Input Format
            </label>
            <textarea
              id="admin-problem-input-format"
              name="inputFormat"
              className={styles.textarea}
              style={{ minHeight: '72px' }}
              value={formData.inputFormat || ''}
              onChange={handleInputChange}
              placeholder="e.g. First line contains integer array nums; second line contains integer target."
            />
          </div>
          <div className={styles.formGroup}>
            <label htmlFor="admin-problem-output-format" className={styles.label}>
              Output Format
            </label>
            <textarea
              id="admin-problem-output-format"
              name="outputFormat"
              className={styles.textarea}
              style={{ minHeight: '72px' }}
              value={formData.outputFormat || ''}
              onChange={handleInputChange}
              placeholder="e.g. Return a JSON array [i, j] representing the matching indices."
            />
          </div>
        </div>

        {/* Constraints */}
        <div className={styles.formGroup}>
          <label htmlFor="admin-problem-constraints" className={styles.label}>
            Constraints (one per line)
          </label>
          <textarea
            id="admin-problem-constraints"
            name="constraints"
            className={`${styles.textarea} ${styles.codeArea}`}
            value={formData.constraints}
            onChange={handleInputChange}
            placeholder="1 <= nums.length <= 10^4&#10;-10^4 <= nums[i] <= 10^4"
          />
          <span className={styles.hint}>Separate each constraint by a new line.</span>
        </div>

        {/* Optional Approach / Explanation */}
        <div className={styles.formGroup}>
          <label htmlFor="admin-problem-explanation" className={styles.label}>
            Approach &amp; Explanation (optional)
          </label>
          <textarea
            id="admin-problem-explanation"
            name="explanation"
            className={styles.textarea}
            style={{ minHeight: '72px' }}
            value={formData.explanation || ''}
            onChange={handleInputChange}
            placeholder="Optional optimal time/space complexity hints or algorithm overview..."
          />
        </div>

        {/* Examples Builder */}
        <div className={styles.formGroup}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <label className={styles.label}>Public Examples (Displayed to users)</label>
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={<Plus size={12} />}
              onClick={handleAddExample}
            >
              Add Example
            </Button>
          </div>

          {formData.examples.map((ex, idx) => (
            <div key={idx} className={styles.examplesBox}>
              <div className={styles.exampleHeader}>
                <span>Example {idx + 1}</span>
                {formData.examples.length > 1 && (
                  <button
                    type="button"
                    className={styles.removeBtn}
                    onClick={() => handleRemoveExample(idx)}
                  >
                    Remove
                  </button>
                )}
              </div>
              <div className={styles.formRow2}>
                <Input
                  id={`problem-example-input-${idx}`}
                  label="Input"
                  value={ex.input}
                  onChange={(e) => handleExampleChange(idx, 'input', e.target.value)}
                  placeholder="nums = [-1,0,3,5,9,12], target = 9"
                  required
                />
                <Input
                  id={`problem-example-output-${idx}`}
                  label="Expected Output"
                  value={ex.output}
                  onChange={(e) => handleExampleChange(idx, 'output', e.target.value)}
                  placeholder="4"
                  required
                />
              </div>
              <Input
                id={`problem-example-explanation-${idx}`}
                label="Explanation (optional)"
                value={ex.explanation}
                onChange={(e) => handleExampleChange(idx, 'explanation', e.target.value)}
                placeholder="9 exists in nums and its index is 4"
              />
            </div>
          ))}
        </div>

        {/* Starter Code Configuration */}
        <div className={styles.formGroup}>
          <label htmlFor={`problem-starter-${activeCodeLang}`} className={styles.label}>
            Starter Code Templates
          </label>
          <div className={styles.codeLangTabs}>
            {STARTER_CODE_LANGUAGES.map((lang) => (
              <button
                key={lang.id}
                type="button"
                className={`${styles.codeLangBtn} ${
                  activeCodeLang === lang.id ? styles.codeLangBtnActive : ''
                }`}
                onClick={() => setActiveCodeLang(lang.id)}
              >
                {lang.label}
              </button>
            ))}
          </div>

          <textarea
            id={`problem-starter-${activeCodeLang}`}
            name={`starter-${activeCodeLang}`}
            aria-label={`${activeCodeLang} starter code template`}
            className={`${styles.textarea} ${styles.codeArea}`}
            style={{ minHeight: '120px' }}
            value={formData.starterCode[activeCodeLang] || ''}
            onChange={(e) => handleStarterCodeChange(activeCodeLang, e.target.value)}
            placeholder={`Write ${activeCodeLang} starter boilerplate function or class...`}
          />
        </div>

        {/* Judge Test Cases Configuration */}
        <div className={styles.formGroup}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.5rem'
            }}
          >
            <div>
              <label className={styles.label}>
                Judge Test Cases ({sampleTestCases.length} Sample / {hiddenCount} Hidden)
              </label>
              <div className={styles.hint}>
                Hidden test cases are verified server-side only and never exposed in public APIs.
              </div>
            </div>
            <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
              <Button
                type="button"
                variant={previewSampleCases ? 'secondary' : 'outline'}
                size="sm"
                icon={<Eye size={12} />}
                onClick={() => setPreviewSampleCases((prev) => !prev)}
              >
                {previewSampleCases ? 'Edit Test Cases' : 'Preview Sample Cases'}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                icon={<Plus size={12} />}
                onClick={() => handleAddTestCase(true)}
              >
                Add Test Case
              </Button>
            </div>
          </div>

          {previewSampleCases ? (
            <div className={styles.samplePreviewPanel} aria-label="Sample test cases preview">
              <div className={styles.samplePreviewBanner}>
                <Sparkles size={14} />
                <span>
                  Showing {sampleTestCases.length} sample test case(s). {hiddenCount} hidden judge
                  case(s) remain protected and excluded from public preview.
                </span>
              </div>

              {sampleTestCases.length === 0 ? (
                <div className={styles.hint} style={{ padding: '0.75rem 0' }}>
                  No sample test cases marked yet. Uncheck &ldquo;Hidden from users&rdquo; on at least
                  one test case to mark it as a sample case.
                </div>
              ) : (
                sampleTestCases.map((tc, idx) => (
                  <div key={idx} className={styles.testCaseCard}>
                    <div className={styles.testCaseHeader}>
                      <div className={styles.testCaseNumber}>
                        <Code2 size={14} />
                        <span>Sample Case #{idx + 1}</span>
                        <span className={styles.testCaseBadgeSample}>Public Sample</span>
                      </div>
                    </div>
                    <div className={styles.formRow2}>
                      <div>
                        <span className={styles.hint}>Standard Input</span>
                        <pre className={styles.samplePreviewPre}>{tc.input || '(empty)'}</pre>
                      </div>
                      <div>
                        <span className={styles.hint}>Expected Output</span>
                        <pre className={styles.samplePreviewPre}>
                          {tc.expectedOutput || '(empty)'}
                        </pre>
                      </div>
                    </div>
                  </div>
                ))
              )}

              {hiddenCount > 0 && (
                <div className={styles.hiddenSummaryNote}>
                  <Lock size={13} />
                  <span>{hiddenCount} hidden test case(s) protected for judge evaluation only.</span>
                </div>
              )}
            </div>
          ) : (
            formData.judgeTestCases.map((tc, idx) => (
              <div key={idx} className={styles.testCaseCard}>
                <div className={styles.testCaseHeader}>
                  <div className={styles.testCaseNumber}>
                    <span>Test Case #{idx + 1}</span>
                    <span
                      className={
                        tc.isHidden
                          ? styles.testCaseBadgeHidden
                          : styles.testCaseBadgeSample
                      }
                    >
                      {tc.isHidden ? 'Hidden (Judge Only)' : 'Sample (Public)'}
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <label className={styles.checkboxLabel}>
                      <input
                        type="checkbox"
                        checked={tc.isHidden}
                        onChange={(e) => handleTestCaseChange(idx, 'isHidden', e.target.checked)}
                      />
                      Hidden from users
                    </label>

                    {formData.judgeTestCases.length > 1 && (
                      <button
                        type="button"
                        className={styles.removeBtn}
                        onClick={() => handleRemoveTestCase(idx)}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>

                <div className={styles.formRow2}>
                  <div>
                    <label
                      htmlFor={`problem-tc-input-${idx}`}
                      className={styles.hint}
                      style={{ display: 'block', marginBottom: '0.2rem' }}
                    >
                      Input (standard input format)
                    </label>
                    <textarea
                      id={`problem-tc-input-${idx}`}
                      aria-label={`Test case ${idx + 1} input`}
                      className={`${styles.textarea} ${styles.codeArea}`}
                      style={{ minHeight: '60px' }}
                      value={tc.input}
                      onChange={(e) => handleTestCaseChange(idx, 'input', e.target.value)}
                      placeholder="e.g. [-1,0,3,5,9,12]\n9"
                      required
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`problem-tc-output-${idx}`}
                      className={styles.hint}
                      style={{ display: 'block', marginBottom: '0.2rem' }}
                    >
                      Expected Output
                    </label>
                    <textarea
                      id={`problem-tc-output-${idx}`}
                      aria-label={`Test case ${idx + 1} expected output`}
                      className={`${styles.textarea} ${styles.codeArea}`}
                      style={{ minHeight: '60px' }}
                      value={tc.expectedOutput}
                      onChange={(e) => handleTestCaseChange(idx, 'expectedOutput', e.target.value)}
                      placeholder="e.g. 4"
                      required
                    />
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </form>
    </Modal>
  );
}
