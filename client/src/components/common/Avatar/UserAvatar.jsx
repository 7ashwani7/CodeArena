import { useState, useEffect } from 'react';
import { User } from 'lucide-react';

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
  const initial = (name || username || '').trim().charAt(0).toUpperCase();

  return (
    <div className={className}>
      {trimmedSrc && !imgFailed ? (
        <img
          src={trimmedSrc}
          alt={alt || name || username || 'User avatar'}
          className={imgClassName}
          style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 'inherit' }}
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
