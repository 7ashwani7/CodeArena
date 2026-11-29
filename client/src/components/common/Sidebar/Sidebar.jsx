import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import styles from './Sidebar.module.css';

/**
 * Collapsible developer tool Sidebar component.
 */
export function Sidebar({
  children,
  collapsed: controlledCollapsed,
  onToggle,
  className = '',
  collapsible = true
}) {
  const [internalCollapsed, setInternalCollapsed] = useState(false);
  const isCollapsed = controlledCollapsed !== undefined ? controlledCollapsed : internalCollapsed;

  const handleToggle = () => {
    if (onToggle) {
      onToggle(!isCollapsed);
    } else {
      setInternalCollapsed(!isCollapsed);
    }
  };

  const collapseClass = isCollapsed ? styles.collapsed : '';

  return (
    <aside className={`${styles.sidebar} ${collapseClass} ${className}`}>
      <div className={styles.inner}>
        {children}
        {collapsible && (
          <button
            type="button"
            className={styles.toggleBtn}
            onClick={handleToggle}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isCollapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
          </button>
        )}
      </div>
    </aside>
  );
}

export function SidebarHeader({ children, className = '' }) {
  return <div className={`${styles.header} ${className}`}>{children}</div>;
}

export function SidebarNav({ children, title, className = '' }) {
  return (
    <div className={`${styles.navSection} ${className}`}>
      {title && <div className={styles.sectionTitle}>{title}</div>}
      <nav className={styles.nav}>{children}</nav>
    </div>
  );
}

export function SidebarItem({
  to,
  href,
  icon,
  label,
  badge,
  active,
  onClick,
  className = ''
}) {
  const content = (
    <>
      {icon && <span className={styles.itemIcon}>{icon}</span>}
      <span className={styles.itemLabel}>{label}</span>
      {badge !== undefined && badge !== null && (
        <span className={styles.itemBadge}>{badge}</span>
      )}
    </>
  );

  if (to) {
    return (
      <NavLink
        to={to}
        className={({ isActive }) =>
          `${styles.item} ${isActive || active ? styles.active : ''} ${className}`
        }
        onClick={onClick}
      >
        {content}
      </NavLink>
    );
  }

  if (href) {
    return (
      <a
        href={href}
        className={`${styles.item} ${active ? styles.active : ''} ${className}`}
        onClick={onClick}
      >
        {content}
      </a>
    );
  }

  return (
    <button
      type="button"
      className={`${styles.item} ${active ? styles.active : ''} ${className}`}
      onClick={onClick}
    >
      {content}
    </button>
  );
}

export function SidebarFooter({ children, className = '' }) {
  return <div className={`${styles.footer} ${className}`}>{children}</div>;
}
