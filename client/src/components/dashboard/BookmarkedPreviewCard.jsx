import { Link } from 'react-router-dom';
import { Bookmark, ArrowRight, CheckCircle2, Clock } from 'lucide-react';
import { Card } from '../common/Card/Card';
import { Badge } from '../common/Badge/Badge';
import { Button } from '../common/Button/Button';
import styles from './BookmarkedPreviewCard.module.css';

/**
 * Compact overview card previewing the user's bookmarked problems from MongoDB.
 */
export function BookmarkedPreviewCard({
  bookmarkedProblems = [],
  totalBookmarked = 0,
  onOpenBookmarksTab
}) {
  return (
    <Card bordered padding="md" className={styles.panel}>
      <div className={styles.header}>
        <div className={styles.titleRow}>
          <Bookmark size={16} className={styles.headerIcon} />
          <h3 className={styles.title}>Saved Bookmarks ({totalBookmarked})</h3>
        </div>
        {onOpenBookmarksTab && (
          <button type="button" onClick={onOpenBookmarksTab} className={styles.viewAllBtn}>
            <span>Manage bookmarks</span>
            <ArrowRight size={13} />
          </button>
        )}
      </div>

      {bookmarkedProblems.length === 0 ? (
        <div className={styles.emptyNotice}>
          <Bookmark size={26} className={styles.emptyIcon} />
          <div className={styles.emptyTitle}>
            {totalBookmarked > 0 ? `${totalBookmarked} Saved Challenges` : 'No Bookmarks Yet'}
          </div>
          <p className={styles.emptyText}>
            {totalBookmarked > 0
              ? 'Open the Bookmarked Problems tab above to view and manage your saved list.'
              : 'Bookmark challenging problems from the catalogue to revisit them later.'}
          </p>
          {totalBookmarked > 0 && onOpenBookmarksTab ? (
            <Button variant="outline" size="sm" onClick={onOpenBookmarksTab}>
              Open Saved List
            </Button>
          ) : (
            <Link to="/bookmarks">
              <Button variant="outline" size="sm">
                Open Saved Problems
              </Button>
            </Link>
          )}
        </div>
      ) : (
        <div className={styles.bookmarkList}>
          {bookmarkedProblems.map((b) => {
            const prob = b.problem || {};
            const isSolved = prob.status === 'Solved';
            return (
              <div key={b.bookmarkId || prob._id} className={styles.bookmarkRow}>
                <div className={styles.rowLeft}>
                  {isSolved ? (
                    <CheckCircle2 size={14} className={styles.solvedIcon} title="Solved" />
                  ) : (
                    <Clock size={14} className={styles.pendingIcon} title="Unsolved" />
                  )}
                  {prob.slug ? (
                    <Link to={`/problems/${prob.slug}`} className={styles.problemLink}>
                      {prob.title}
                    </Link>
                  ) : (
                    <span className={styles.problemLink}>{prob.title || 'Unavailable Problem'}</span>
                  )}
                </div>
                <Badge variant={(prob.difficulty || 'Easy').toLowerCase()}>
                  {prob.difficulty}
                </Badge>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
