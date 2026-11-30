import { Trash2, ClipboardPaste } from 'lucide-react';
import { Button } from '../common/Button/Button';
import styles from './CustomInputPanel.module.css';

/**
 * Custom stdin input panel wired for Phase 09 Judge0 custom test runs.
 */
export function CustomInputPanel({
  value = '',
  enabled = false,
  onEnabledChange,
  onChange,
  sampleInput = '',
  onClear
}) {
  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <label className={styles.toggleLabel}>
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => onEnabledChange?.(e.target.checked)}
            aria-label="Run with custom input"
          />
          <span>Run Code with custom input (stdin)</span>
        </label>
        <div className={styles.actions}>
          {sampleInput && (
            <Button
              variant="ghost"
              size="sm"
              icon={<ClipboardPaste size={12} />}
              onClick={() => onChange?.(sampleInput)}
              title="Populate from Example 1"
            >
              Use Example 1
            </Button>
          )}
          {value && (
            <Button
              variant="ghost"
              size="sm"
              icon={<Trash2 size={12} />}
              onClick={onClear}
              title="Clear custom input"
            >
              Clear
            </Button>
          )}
        </div>
      </div>

      <textarea
        className={styles.textarea}
        aria-label="Custom test input"
        placeholder="Enter custom input lines to execute via Judge0..."
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        spellCheck={false}
      />

      <p className={styles.note}>
        {enabled && value.trim()
          ? 'Custom Input mode is active: clicking Run Code will execute your code with the stdin above.'
          : 'Enable custom input or enter stdin lines above to override sample test cases on Run Code.'}
      </p>
    </div>
  );
}
