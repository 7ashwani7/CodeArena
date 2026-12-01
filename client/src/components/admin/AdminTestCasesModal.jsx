import { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  Edit2,
  Trash2,
  Eye,
  Lock,
  CheckCircle2,
  AlertCircle,
  FlaskConical,
  Save,
  X
} from 'lucide-react';
import { Modal } from '../common/Modal/Modal';
import { Button } from '../common/Button/Button';
import { problemService } from '../../services/problemService';
import { useToast } from '../../context/ToastContext';
import styles from '../../pages/AdminPage/AdminPage.module.css';

function validateTestCaseDraft(draft) {
  if (!draft.input || !String(draft.input).trim()) {
    return 'Input is required and cannot be empty or whitespace-only.';
  }
  if (!draft.expectedOutput || !String(draft.expectedOutput).trim()) {
    return 'Expected output is required and cannot be empty or whitespace-only.';
  }
  if (String(draft.input).length > 50000 || String(draft.expectedOutput).length > 50000) {
    return 'Input and expected output cannot exceed 50,000 characters.';
  }
  return '';
}

/**
 * Dedicated Admin Test Case Manager Modal (Phase 14).
 * Supports adding, editing, deleting, toggling sample vs hidden visibility,
 * input/expectedOutput validation, and live sample test case preview.
 */
export function AdminTestCasesModal({ isOpen, onClose, problem, onTestCasesUpdated }) {
  const toast = useToast();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [data, setData] = useState(null);
  const [viewMode, setViewMode] = useState('manage'); // 'manage' | 'preview'

  // New test case draft
  const [newCase, setNewCase] = useState({ input: '', expectedOutput: '', isHidden: true });
  const [addError, setAddError] = useState('');
  const [adding, setAdding] = useState(false);

  // Edit existing test case state
  const [editingIndex, setEditingIndex] = useState(null);
  const [editDraft, setEditDraft] = useState({ input: '', expectedOutput: '', isHidden: true });
  const [editError, setEditError] = useState('');
  const [savingIndex, setSavingIndex] = useState(null);

  // Delete confirmation index
  const [confirmDeleteIndex, setConfirmDeleteIndex] = useState(null);
  const [deletingIndex, setDeletingIndex] = useState(null);

  const problemId = problem?._id;

  const loadTestCases = useCallback(async () => {
    if (!problemId) return;
    setLoading(true);
    setError('');
    try {
      const result = await problemService.getAdminTestCases(problemId);
      setData(result);
    } catch (err) {
      setError(err?.message || 'Failed to load test cases');
    } finally {
      setLoading(false);
    }
  }, [problemId]);

  useEffect(() => {
    if (isOpen && problemId) {
      setViewMode('manage');
      setEditingIndex(null);
      setConfirmDeleteIndex(null);
      setAddError('');
      setEditError('');
      setNewCase({ input: '', expectedOutput: '', isHidden: true });
      loadTestCases();
    }
  }, [isOpen, problemId, loadTestCases]);

  const handleAddTestCase = async (e) => {
    e.preventDefault();
    const validationErr = validateTestCaseDraft(newCase);
    if (validationErr) {
      setAddError(validationErr);
      return;
    }

    setAdding(true);
    setAddError('');
    try {
      const updated = await problemService.addAdminTestCase(problem._id, {
        input: newCase.input,
        expectedOutput: newCase.expectedOutput,
        isHidden: Boolean(newCase.isHidden)
      });
      setData(updated);
      setNewCase({ input: '', expectedOutput: '', isHidden: true });
      toast.success('Test case added');
      onTestCasesUpdated?.();
    } catch (err) {
      setAddError(err?.message || 'Failed to add test case');
    } finally {
      setAdding(false);
    }
  };

  const startEdit = (tc) => {
    setEditingIndex(tc.index);
    setEditDraft({
      input: tc.input,
      expectedOutput: tc.expectedOutput,
      isHidden: Boolean(tc.isHidden)
    });
    setEditError('');
    setConfirmDeleteIndex(null);
  };

  const handleSaveEdit = async (index) => {
    const validationErr = validateTestCaseDraft(editDraft);
    if (validationErr) {
      setEditError(validationErr);
      return;
    }

    setSavingIndex(index);
    setEditError('');
    try {
      const updated = await problemService.updateAdminTestCase(problem._id, index, {
        input: editDraft.input,
        expectedOutput: editDraft.expectedOutput,
        isHidden: Boolean(editDraft.isHidden)
      });
      setData(updated);
      setEditingIndex(null);
      toast.success(`Test case #${index + 1} updated`);
      onTestCasesUpdated?.();
    } catch (err) {
      setEditError(err?.message || 'Failed to update test case');
    } finally {
      setSavingIndex(null);
    }
  };

  const handleToggleVisibility = async (tc) => {
    setSavingIndex(tc.index);
    try {
      const updated = await problemService.updateAdminTestCase(problem._id, tc.index, {
        input: tc.input,
        expectedOutput: tc.expectedOutput,
        isHidden: !tc.isHidden
      });
      setData(updated);
      toast.success(
        `Test case #${tc.index + 1} marked as ${!tc.isHidden ? 'Hidden' : 'Sample'}`
      );
      onTestCasesUpdated?.();
    } catch (err) {
      toast.error(err?.message || 'Failed to toggle test case visibility');
    } finally {
      setSavingIndex(null);
    }
  };

  const handleDeleteTestCase = async (index) => {
    setDeletingIndex(index);
    try {
      const updated = await problemService.deleteAdminTestCase(problem._id, index);
      setData(updated);
      setConfirmDeleteIndex(null);
      if (editingIndex === index) setEditingIndex(null);
      toast.success(`Test case #${index + 1} deleted`);
      onTestCasesUpdated?.();
    } catch (err) {
      toast.error(err?.message || 'Failed to delete test case');
    } finally {
      setDeletingIndex(null);
    }
  };

  const testCases = data?.testCases || [];
  const sampleCases = testCases.filter((tc) => !tc.isHidden);
  const summary = data?.summary || {
    total: testCases.length,
    sample: sampleCases.length,
    hidden: testCases.length - sampleCases.length
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={problem ? `Test Case Manager — ${problem.title}` : 'Test Case Manager'}
      maxWidth="840px"
      footer={
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
          <span className={styles.hint}>
            Total: <strong>{summary.total}</strong> • Sample: <strong>{summary.sample}</strong> • Hidden:{' '}
            <strong>{summary.hidden}</strong>
          </span>
          <Button variant="secondary" onClick={onClose}>
            Done
          </Button>
        </div>
      }
    >
      <div className={styles.formGrid}>
        {/* Top Control Bar */}
        <div className={styles.tcManagerToolbar}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            <span className={styles.testCaseBadgeSample}>
              <Eye size={12} /> {summary.sample} Sample
            </span>
            <span className={styles.testCaseBadgeHidden}>
              <Lock size={12} /> {summary.hidden} Hidden
            </span>
            {data && (
              <span className={styles.hint}>
                Limits: {data.timeLimitMs ?? 2000} ms / {data.memoryLimitMb ?? 128} MB
              </span>
            )}
          </div>

          <div className={styles.codeLangTabs} style={{ marginBottom: 0 }}>
            <button
              type="button"
              className={`${styles.codeLangBtn} ${viewMode === 'manage' ? styles.codeLangBtnActive : ''}`}
              onClick={() => setViewMode('manage')}
            >
              <FlaskConical size={12} style={{ marginRight: '0.25rem' }} />
              Manage All ({summary.total})
            </button>
            <button
              type="button"
              className={`${styles.codeLangBtn} ${viewMode === 'preview' ? styles.codeLangBtnActive : ''}`}
              onClick={() => setViewMode('preview')}
            >
              <Eye size={12} style={{ marginRight: '0.25rem' }} />
              Preview Sample ({summary.sample})
            </button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className={styles.formErrorBanner}
            style={{ justifyContent: 'space-between', alignItems: 'center' }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <AlertCircle size={15} /> {error}
            </span>
            {!loading && (
              <Button variant="secondary" size="sm" onClick={loadTestCases}>
                Retry
              </Button>
            )}
          </div>
        )}

        {loading && !data ? (
          <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
            Loading problem test cases...
          </div>
        ) : viewMode === 'preview' ? (
          <div className={styles.samplePreviewPanel} aria-label="Sample test cases preview">
            <div className={styles.previewSecurityNotice}>
              <CheckCircle2 size={16} />
              <span>
                Public Sample Preview: Showing {sampleCases.length} sample case(s). {summary.hidden}{' '}
                hidden judge case(s) are strictly protected and excluded from public endpoints.
              </span>
            </div>

            {sampleCases.length === 0 ? (
              <div className={styles.hint} style={{ padding: '1rem 0' }}>
                No sample test cases are marked public for this problem yet. Switch to &ldquo;Manage
                All&rdquo; to mark a test case as Sample or add one.
              </div>
            ) : (
              sampleCases.map((tc, i) => (
                <div key={tc.index} className={styles.testCaseCard}>
                  <div className={styles.testCaseHeader}>
                    <div className={styles.testCaseNumber}>
                      <span>Sample Case #{i + 1}</span>
                      <span className={styles.testCaseBadgeSample}>Sample (Public)</span>
                    </div>
                  </div>
                  <div className={styles.formRow2}>
                    <div>
                      <span className={styles.hint}>Standard Input</span>
                      <pre className={styles.samplePreviewPre}>{tc.input}</pre>
                    </div>
                    <div>
                      <span className={styles.hint}>Expected Output</span>
                      <pre className={styles.samplePreviewPre}>{tc.expectedOutput}</pre>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        ) : (
          <>
            {/* Existing Test Cases List */}
            {testCases.length === 0 ? (
              <div className={styles.examplesBox}>
                <span className={styles.hint}>
                  No judge test cases configured yet. Add a sample or hidden test case below.
                </span>
              </div>
            ) : (
              testCases.map((tc) => {
                const isEditing = editingIndex === tc.index;
                const isConfirmingDelete = confirmDeleteIndex === tc.index;

                return (
                  <div key={tc.index} className={styles.testCaseCard}>
                    <div className={styles.testCaseHeader}>
                      <div className={styles.testCaseNumber}>
                        <span>Test Case #{tc.index + 1}</span>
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

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        {!isEditing && (
                          <>
                            <button
                              type="button"
                              className={styles.tcTextActionBtn}
                              onClick={() => handleToggleVisibility(tc)}
                              disabled={savingIndex === tc.index}
                            >
                              {tc.isHidden ? 'Mark Sample' : 'Mark Hidden'}
                            </button>
                            <button
                              type="button"
                              className={styles.iconActionBtn}
                              onClick={() => startEdit(tc)}
                              aria-label={`Edit test case ${tc.index + 1}`}
                              title="Edit test case"
                            >
                              <Edit2 size={13} />
                            </button>
                            {isConfirmingDelete ? (
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="danger"
                                  loading={deletingIndex === tc.index}
                                  onClick={() => handleDeleteTestCase(tc.index)}
                                >
                                  Confirm Delete
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setConfirmDeleteIndex(null)}
                                >
                                  Cancel
                                </Button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                className={`${styles.iconActionBtn} ${styles.danger}`}
                                onClick={() => setConfirmDeleteIndex(tc.index)}
                                aria-label={`Delete test case ${tc.index + 1}`}
                                title="Delete test case"
                              >
                                <Trash2 size={13} />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>

                    {isEditing ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                        {editError && (
                          <div role="alert" className={styles.formErrorBanner}>
                            {editError}
                          </div>
                        )}
                        <label className={styles.checkboxLabel}>
                          <input
                            type="checkbox"
                            checked={editDraft.isHidden}
                            onChange={(e) =>
                              setEditDraft((prev) => ({ ...prev, isHidden: e.target.checked }))
                            }
                          />
                          Hidden from users (unchecked = Public Sample test case)
                        </label>
                        <div className={styles.formRow2}>
                          <div>
                            <span className={styles.hint}>Standard Input</span>
                            <textarea
                              aria-label={`Edit input for test case ${tc.index + 1}`}
                              className={`${styles.textarea} ${styles.codeArea}`}
                              style={{ minHeight: '68px' }}
                              value={editDraft.input}
                              onChange={(e) =>
                                setEditDraft((prev) => ({ ...prev, input: e.target.value }))
                              }
                            />
                          </div>
                          <div>
                            <span className={styles.hint}>Expected Output</span>
                            <textarea
                              aria-label={`Edit expected output for test case ${tc.index + 1}`}
                              className={`${styles.textarea} ${styles.codeArea}`}
                              style={{ minHeight: '68px' }}
                              value={editDraft.expectedOutput}
                              onChange={(e) =>
                                setEditDraft((prev) => ({
                                  ...prev,
                                  expectedOutput: e.target.value
                                }))
                              }
                            />
                          </div>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            icon={<X size={12} />}
                            onClick={() => setEditingIndex(null)}
                          >
                            Cancel
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="primary"
                            icon={<Save size={12} />}
                            loading={savingIndex === tc.index}
                            onClick={() => handleSaveEdit(tc.index)}
                          >
                            Save Changes
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className={styles.formRow2}>
                        <div>
                          <span className={styles.hint}>Input</span>
                          <pre className={styles.samplePreviewPre}>{tc.input}</pre>
                        </div>
                        <div>
                          <span className={styles.hint}>Expected Output</span>
                          <pre className={styles.samplePreviewPre}>{tc.expectedOutput}</pre>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}

            {/* Add New Test Case Form */}
            <form onSubmit={handleAddTestCase} className={styles.examplesBox}>
              <div className={styles.exampleHeader}>
                <span>Add New Test Case</span>
                <label className={styles.checkboxLabel}>
                  <input
                    type="checkbox"
                    checked={newCase.isHidden}
                    onChange={(e) =>
                      setNewCase((prev) => ({ ...prev, isHidden: e.target.checked }))
                    }
                  />
                  Hidden (Judge Only)
                </label>
              </div>

              {addError && (
                <div role="alert" className={styles.formErrorBanner}>
                  {addError}
                </div>
              )}

              <div className={styles.formRow2}>
                <div className={styles.formGroup}>
                  <label htmlFor="new-tc-input" className={styles.hint}>
                    Standard Input *
                  </label>
                  <textarea
                    id="new-tc-input"
                    className={`${styles.textarea} ${styles.codeArea}`}
                    style={{ minHeight: '64px' }}
                    value={newCase.input}
                    onChange={(e) =>
                      setNewCase((prev) => ({ ...prev, input: e.target.value }))
                    }
                    placeholder="e.g. [2,7,11,15]\n9"
                  />
                </div>
                <div className={styles.formGroup}>
                  <label htmlFor="new-tc-output" className={styles.hint}>
                    Expected Output *
                  </label>
                  <textarea
                    id="new-tc-output"
                    className={`${styles.textarea} ${styles.codeArea}`}
                    style={{ minHeight: '64px' }}
                    value={newCase.expectedOutput}
                    onChange={(e) =>
                      setNewCase((prev) => ({ ...prev, expectedOutput: e.target.value }))
                    }
                    placeholder="e.g. [0,1]"
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <Button type="submit" size="sm" variant="primary" icon={<Plus size={13} />} loading={adding}>
                  Add Test Case
                </Button>
              </div>
            </form>
          </>
        )}
      </div>
    </Modal>
  );
}
