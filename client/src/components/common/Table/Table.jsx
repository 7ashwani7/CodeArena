import styles from './Table.module.css';

/**
 * Developer-grade Table component with accessible markup and subtle hover states.
 */
export function Table({ children, className = '', containerClassName = '', ...rest }) {
  return (
    <div className={`${styles.container} ${containerClassName}`}>
      <table className={`${styles.table} ${className}`} {...rest}>
        {children}
      </table>
    </div>
  );
}

export function TableHeader({ children, className = '', ...rest }) {
  return (
    <thead className={`${styles.thead} ${className}`} {...rest}>
      {children}
    </thead>
  );
}

export function TableBody({ children, className = '', ...rest }) {
  return (
    <tbody className={`${styles.tbody} ${className}`} {...rest}>
      {children}
    </tbody>
  );
}

export function TableFooter({ children, className = '', ...rest }) {
  return (
    <tfoot className={`${styles.tfoot} ${className}`} {...rest}>
      {children}
    </tfoot>
  );
}

export function TableRow({ children, className = '', hover = true, ...rest }) {
  const hoverClass = hover ? styles.hoverable : '';
  return (
    <tr className={`${styles.row} ${hoverClass} ${className}`} {...rest}>
      {children}
    </tr>
  );
}

export function TableHead({
  children,
  className = '',
  align = 'left',
  width,
  sortable = false,
  sorted,
  onSort,
  ...rest
}) {
  const alignClass = styles[`align-${align}`] || styles['align-left'];
  const sortableClass = sortable ? styles.sortable : '';
  const ariaSort = sortable
    ? sorted === 'asc'
      ? 'ascending'
      : sorted === 'desc'
      ? 'descending'
      : 'none'
    : undefined;

  return (
    <th
      className={`${styles.th} ${alignClass} ${sortableClass} ${className}`}
      style={width ? { width } : undefined}
      aria-sort={ariaSort}
      {...rest}
    >
      {sortable && onSort ? (
        <button type="button" className={styles.sortButton} onClick={onSort}>
          <span>{children}</span>
          <span className={styles.sortIndicator} aria-hidden="true">
            {sorted === 'asc' ? '▲' : sorted === 'desc' ? '▼' : '↕'}
          </span>
        </button>
      ) : (
        <div className={styles.thContent}>
          <span>{children}</span>
        </div>
      )}
    </th>
  );
}

export function TableCell({
  children,
  className = '',
  align = 'left',
  ...rest
}) {
  const alignClass = styles[`align-${align}`] || styles['align-left'];
  return (
    <td className={`${styles.td} ${alignClass} ${className}`} {...rest}>
      {children}
    </td>
  );
}

export function TableCaption({ children, className = '', ...rest }) {
  return (
    <caption className={`${styles.caption} ${className}`} {...rest}>
      {children}
    </caption>
  );
}
