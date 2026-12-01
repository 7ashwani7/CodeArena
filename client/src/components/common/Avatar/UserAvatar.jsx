import { useState, useEffect } from 'react';
import { User } from 'lucide-react';

/**
 * Restricts avatar image sources to safe HTTP/HTTPS or same-origin relative paths
 * to block dangerous schemes (e.g. javascript:, data:text/html, protocol-relative //).
 */
export function isSafeAvatarUrl(url) {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//');
  }
  return trimmed.startsWith('https://') || trimmed.startsWith('http://');
}

/**
 * Displays a user's avatar image with automatic fallback to initials or User icon.
 */
export function UserAvatar({
  src = '',
  name = '',
  username = '',
  alt,
  className = '',
  imgClassName = '',
  iconSize = 14
}) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  const trimmedSrc = typeof src === 'string' ? src.trim() : '';
  const safeSrc = isSafeAvatarUrl(trimmedSrc) ? trimmedSrc : '';
  const initial = (name || username || '').trim().charAt(0).toUpperCase();

  return (
    <div className={className}>
      {safeSrc && !imgFailed ? (
        <img
          src={safeSrc}
          alt={alt || name || username || 'User avatar'}
          className={imgClassName}
          style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 'inherit' }}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
        />
      ) : initial ? (
        initial
      ) : (
        <User size={iconSize} />
      )}
    </div>
  );
}
