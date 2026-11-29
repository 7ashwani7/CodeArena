import { Trash2, ClipboardPaste } from 'lucide-react';
import { Button } from '../common/Button/Button';
import styles from './CustomInputPanel.module.css';

/**
 * Custom stdin input panel prepared for interactive test runs.
 */
export function CustomInputPanel({
  value = '',
  onChange,
  sampleInput = '',
  onClear
}) {
  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <span className={styles.label}>Custom Standard Input (stdin)</span>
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
        placeholder="Enter custom input lines to prepare for execution..."
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        spellCheck={false}
      />

      <p className={styles.note}>
        Custom input is preserved while switching tabs and will be passed to sample runs in execution mode.
      </p>
    </div>
  );
}
