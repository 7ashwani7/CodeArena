import {
  RotateCcw,
  Copy,
  Check,
  Wand2,
  Minus,
  Plus
} from 'lucide-react';
import { Button } from '../common/Button/Button';
import { Select } from '../common/Select/Select';
import { EDITOR_FONT_MIN, EDITOR_FONT_MAX } from '../../utils/editorStorage';
import styles from './EditorToolbar.module.css';

/**
 * Reusable editor toolbar with language switcher, font size controls,
 * code formatter, clipboard copy, and starter-template reset.
 */
export function EditorToolbar({
  supportedLanguages,
  language,
  onLanguageChange,
  fontSize = 13,
  onFontSizeChange,
  isDirty = false,
  copied = false,
  onFormatCode,
  onCopyCode,
  onResetCode
}) {
  return (
    <div className={styles.toolbar}>
      <div className={styles.leftControls}>
        <Select
          options={supportedLanguages}
          value={language}
          onChange={(e) => onLanguageChange?.(e.target.value)}
          style={{ height: '28px', fontSize: '0.8125rem' }}
          aria-label="Select programming language"
        />

        {isDirty && (
          <span className={styles.draftBadge} title="Modified draft saved locally">
            Edited
          </span>
        )}
      </div>

      <div className={styles.rightControls}>
        {/* Font Size Controls */}
        <div className={styles.fontControls} role="group" aria-label="Editor font size">
          <button
            type="button"
            className={styles.iconBtn}
            onClick={() => onFontSizeChange?.(Math.max(EDITOR_FONT_MIN, fontSize - 1))}
            disabled={fontSize <= EDITOR_FONT_MIN}
            aria-label="Decrease font size"
            title="Decrease font size"
          >
            <Minus size={12} />
          </button>
          <span className={styles.fontSizeLabel} data-testid="editor-font-size">
            {fontSize}px
          </span>
          <button
            type="button"
            className={styles.iconBtn}
            onClick={() => onFontSizeChange?.(Math.min(EDITOR_FONT_MAX, fontSize + 1))}
            disabled={fontSize >= EDITOR_FONT_MAX}
            aria-label="Increase font size"
            title="Increase font size"
          >
            <Plus size={12} />
          </button>
        </div>

        {/* Format Code */}
        <Button
          variant="ghost"
          size="sm"
          icon={<Wand2 size={12} />}
          onClick={onFormatCode}
          title="Format source code"
        >
          Format
        </Button>

        {/* Copy Code */}
        <Button
          variant="ghost"
          size="sm"
          icon={copied ? <Check size={12} /> : <Copy size={12} />}
          onClick={onCopyCode}
          title="Copy source code"
        >
          {copied ? 'Copied' : 'Copy'}
        </Button>

        {/* Reset Template */}
        <Button
          variant="ghost"
          size="sm"
          icon={<RotateCcw size={12} />}
          onClick={onResetCode}
          title="Reset code template"
        >
          Reset
        </Button>
      </div>
    </div>
  );
}
