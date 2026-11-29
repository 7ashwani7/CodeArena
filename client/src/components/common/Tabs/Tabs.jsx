import { useRef } from 'react';
import styles from './Tabs.module.css';

/**
 * Modern developer-tool Tabs component supporting underline and segmented box variants.
 */
export function Tabs({
  tabs = [],
  activeTab,
  onChange,
  variant = 'underline', // 'underline' | 'boxed'
  size = 'md', // 'sm' | 'md'
  className = '',
  children
}) {
  const tabListRef = useRef(null);

  const handleKeyDown = (e, index) => {
    let nextIndex = null;
    if (e.key === 'ArrowRight') {
      nextIndex = (index + 1) % tabs.length;
    } else if (e.key === 'ArrowLeft') {
      nextIndex = (index - 1 + tabs.length) % tabs.length;
    } else if (e.key === 'Home') {
      nextIndex = 0;
    } else if (e.key === 'End') {
      nextIndex = tabs.length - 1;
    }

    if (nextIndex !== null) {
      e.preventDefault();
      const nextTab = tabs[nextIndex];
      if (nextTab && !nextTab.disabled) {
        onChange?.(nextTab.id || nextTab.value);
        const buttons = tabListRef.current?.querySelectorAll('button[role="tab"]');
        buttons?.[nextIndex]?.focus();
      }
    }
  };

  const variantClass = styles[variant] || styles.underline;
  const sizeClass = styles[size] || styles.md;

  return (
    <div className={`${styles.tabsWrapper} ${className}`}>
      <div
        className={`${styles.tabList} ${variantClass} ${sizeClass}`}
        role="tablist"
        ref={tabListRef}
      >
        {tabs.map((tab, idx) => {
          const tabId = tab.id || tab.value;
          const isActive = activeTab === tabId;

          return (
            <button
              key={tabId}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-disabled={tab.disabled}
              disabled={tab.disabled}
              tabIndex={isActive ? 0 : -1}
              onClick={() => !tab.disabled && onChange?.(tabId)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              className={`${styles.tabButton} ${isActive ? styles.active : ''}`}
            >
              {tab.icon && <span className={styles.tabIcon}>{tab.icon}</span>}
              <span className={styles.tabLabel}>{tab.label}</span>
              {tab.badge !== undefined && tab.badge !== null && (
                <span className={`${styles.tabBadge} ${isActive ? styles.tabBadgeActive : ''}`}>
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {children && <div className={styles.tabContent}>{children}</div>}
    </div>
  );
}

export function TabPanel({ active, children, className = '', ...rest }) {
  if (!active) return null;
  return (
    <div role="tabpanel" className={`${styles.panel} ${className}`} {...rest}>
      {children}
    </div>
  );
}
