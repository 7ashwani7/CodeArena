import { useState, useEffect } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Code2, Sun, Moon, Search, Menu, X, LogOut } from 'lucide-react';
import { useTheme } from '../../../context/ThemeContext';
import { useAuth } from '../../../context/AuthContext';
import { Button } from '../Button/Button';
import { UserAvatar } from '../Avatar/UserAvatar';
import styles from './Navbar.module.css';

export function Navbar() {
  const { theme, toggleTheme } = useTheme();
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  const closeMobile = () => setMobileOpen(false);

  useEffect(() => {
    const handleSlashShortcut = (e) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target;
      const tag = target?.tagName?.toLowerCase();
      if (
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        target?.isContentEditable ||
        target?.closest?.('.monaco-editor')
      ) {
        return;
      }
      e.preventDefault();
      navigate('/problems');
      const searchInput = document.querySelector('input[type="search"], input[placeholder*="Search problem"]');
      if (searchInput && typeof searchInput.focus === 'function') {
        searchInput.focus();
      }
    };
    window.addEventListener('keydown', handleSlashShortcut);
    return () => window.removeEventListener('keydown', handleSlashShortcut);
  }, [navigate]);

  return (
    <header className={styles.header}>
      <div className={styles.container}>
        <div className={styles.leftArea}>
          <Link to="/" className={styles.brand} aria-label="CodeArena Home">
            <div className={styles.brandIcon}>
              <Code2 size={16} strokeWidth={2.5} />
            </div>
            <span className={styles.brandName}>CodeArena</span>
          </Link>

          <nav className={styles.nav} aria-label="Main Navigation">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `${styles.navLink} ${isActive ? styles.active : ''}`
              }
            >
              Home
            </NavLink>
            <NavLink
              to="/problems"
              className={({ isActive }) =>
                `${styles.navLink} ${isActive ? styles.active : ''}`
              }
            >
              Problems
            </NavLink>
            {isAuthenticated && (
              <>
                <NavLink
                  to="/dashboard"
                  className={({ isActive }) =>
                    `${styles.navLink} ${isActive ? styles.active : ''}`
                  }
                >
                  Dashboard
                </NavLink>
                <NavLink
                  to="/bookmarks"
                  className={({ isActive }) =>
                    `${styles.navLink} ${isActive ? styles.active : ''}`
                  }
                >
                  Saved
                </NavLink>
              </>
            )}
            {isAdmin && (
              <NavLink
                to="/admin"
                className={({ isActive }) =>
                  `${styles.navLink} ${isActive ? styles.active : ''}`
                }
              >
                Admin
              </NavLink>
            )}
          </nav>
        </div>

        <div className={styles.actions}>
          <button
            type="button"
            className={styles.searchBar}
            onClick={() => navigate('/problems')}
            aria-label="Search problems"
          >
            <Search size={14} />
            <span>Search problems...</span>
            <span className={styles.kbd}>/</span>
          </button>

          <button
            type="button"
            className={styles.iconBtn}
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          >
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </button>

          {isAuthenticated ? (
            <div className={styles.userMenu}>
              <Link to="/profile" title="View profile" aria-label="View profile">
                <UserAvatar
                  src={user?.avatar || user?.avatarUrl}
                  name={user?.name}
                  username={user?.username}
                  className={styles.avatar}
                  iconSize={14}
                />
              </Link>
              <button
                type="button"
                className={styles.iconBtn}
                onClick={logout}
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut size={16} />
              </button>
            </div>
          ) : (
            <div className={styles.authButtons}>
              <Link to="/login">
                <Button variant="ghost" size="sm">
                  Log in
                </Button>
              </Link>
              <Link to="/register">
                <Button variant="primary" size="sm">
                  Sign up
                </Button>
              </Link>
            </div>
          )}

          <button
            type="button"
            className={styles.mobileMenuBtn}
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className={`${styles.mobileDrawer} ${styles.mobileDrawerOpen}`}>
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `${styles.navLink} ${isActive ? styles.active : ''}`
            }
            onClick={closeMobile}
          >
            Home
          </NavLink>
          <NavLink
            to="/problems"
            className={({ isActive }) =>
              `${styles.navLink} ${isActive ? styles.active : ''}`
            }
            onClick={closeMobile}
          >
            Problems
          </NavLink>
          {isAuthenticated ? (
            <>
              <NavLink
                to="/dashboard"
                className={({ isActive }) =>
                  `${styles.navLink} ${isActive ? styles.active : ''}`
                }
                onClick={closeMobile}
              >
                Dashboard
              </NavLink>
              <NavLink
                to="/bookmarks"
                className={({ isActive }) =>
                  `${styles.navLink} ${isActive ? styles.active : ''}`
                }
                onClick={closeMobile}
              >
                Saved Problems
              </NavLink>
              {isAdmin && (
                <NavLink
                  to="/admin"
                  className={({ isActive }) =>
                    `${styles.navLink} ${isActive ? styles.active : ''}`
                  }
                  onClick={closeMobile}
                >
                  Admin Panel
                </NavLink>
              )}
              <NavLink
                to="/profile"
                className={({ isActive }) =>
                  `${styles.navLink} ${isActive ? styles.active : ''}`
                }
                onClick={closeMobile}
              >
                My Profile ({user?.username})
              </NavLink>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  logout();
                  closeMobile();
                }}
              >
                Sign out
              </Button>
            </>
          ) : (
            <div className={styles.mobileAuthActions}>
              <Link to="/login" onClick={closeMobile}>
                <Button variant="outline" size="sm" style={{ width: '100%' }}>
                  Log in
                </Button>
              </Link>
              <Link to="/register" onClick={closeMobile}>
                <Button variant="primary" size="sm" style={{ width: '100%' }}>
                  Sign up
                </Button>
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
