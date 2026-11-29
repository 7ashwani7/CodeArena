import styles from './Card.module.css';

/**
 * Developer-focused clean Card component.
 */
export function Card({
  children,
  className = '',
  hoverable = false,
  bordered = true,
  padding = 'md',
  ...rest
}) {
  const hoverClass = hoverable ? styles.hoverable : '';
  const borderClass = bordered ? styles.bordered : '';
  const paddingClass = styles[`padding-${padding}`] || styles['padding-md'];

  return (
    <div
      className={`${styles.card} ${borderClass} ${hoverClass} ${paddingClass} ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}

export function CardHeader({ children, className = '', ...rest }) {
  return (
    <div className={`${styles.header} ${className}`} {...rest}>
      {children}
    </div>
  );
}

export function CardTitle({ children, className = '', as: Component = 'h3', ...rest }) {
  return (
    <Component className={`${styles.title} ${className}`} {...rest}>
      {children}
    </Component>
  );
}

export function CardDescription({ children, className = '', ...rest }) {
  return (
    <p className={`${styles.description} ${className}`} {...rest}>
      {children}
    </p>
  );
}

export function CardContent({ children, className = '', ...rest }) {
  return (
    <div className={`${styles.content} ${className}`} {...rest}>
      {children}
    </div>
  );
}

export function CardFooter({ children, className = '', ...rest }) {
  return (
    <div className={`${styles.footer} ${className}`} {...rest}>
      {children}
    </div>
  );
}
