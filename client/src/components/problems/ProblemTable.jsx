import { Link } from 'react-router-dom';
import { CheckCircle2, Clock, Circle, Bookmark } from 'lucide-react';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell
} from '../common/Table/Table';
import { Badge } from '../common/Badge/Badge';
import { Tooltip } from '../common/Tooltip/Tooltip';
import { formatProblemAcceptance } from '../../utils/formatters';
import styles from './ProblemTable.module.css';

function resolveStatus(problem) {
  if (problem.status) return problem.status;
  if (problem.isSolved) return 'Solved';
  return 'Unsolved';
}

function getColumnSortDirection(currentSort, ascKey, descKey) {
  if (currentSort === ascKey) return 'asc';
  if (currentSort === descKey) return 'desc';
  return undefined;
}

function renderStatusIcon(status) {
  if (status === 'Solved') {
    return (
      <span title="Solved" aria-label="Solved" className={styles.statusIcon}>
        <CheckCircle2 size={16} color="var(--color-easy)" />
      </span>
    );
  }

  if (status === 'Attempted') {
    return (
      <span title="Attempted" aria-label="Attempted" className={styles.statusIcon}>
        <Clock size={16} color="var(--color-medium)" />
      </span>
    );
  }

  return (
    <span title="Unsolved" aria-label="Unsolved" className={styles.statusIcon}>
      <Circle size={14} color="var(--color-text-muted)" />
    </span>
  );
}

/**
 * Problems Catalogue Table with sortable headers, difficulty badges, reliable acceptance rate,
 * clickable topic tags, completion status, and bookmark toggles.
 */
export function ProblemTable({
  problems = [],
  page = 1,
  limit = 10,
  sort = 'newest',
  onSortChange,
  onTopicClick,
  onToggleBookmark
}) {
  const handleCycleSort = (ascKey, descKey) => {
    if (!onSortChange) return;
    if (sort === ascKey) {
      onSortChange(descKey);
    } else if (sort === descKey) {
      onSortChange('newest');
    } else {
      onSortChange(ascKey);
    }
  };

  const titleSorted = getColumnSortDirection(sort, 'title_asc', 'title_desc');
  const difficultySorted = getColumnSortDirection(sort, 'difficulty_asc', 'difficulty_desc');
  const acceptanceSorted = getColumnSortDirection(sort, 'acceptance_asc', 'acceptance_desc');

  return (
    <Table aria-label="Coding problems catalogue">
      <TableHeader>
        <TableRow hover={false}>
          <TableHead width={68} align="center">
            Status
          </TableHead>
          <TableHead
            sortable
            sorted={titleSorted}
            onSort={() => handleCycleSort('title_asc', 'title_desc')}
            aria-sort={
              titleSorted === 'asc'
                ? 'ascending'
                : titleSorted === 'desc'
                  ? 'descending'
                  : 'none'
            }
          >
            Title
          </TableHead>
          <TableHead
            width={125}
            sortable
            sorted={difficultySorted}
            onSort={() => handleCycleSort('difficulty_asc', 'difficulty_desc')}
            aria-sort={
              difficultySorted === 'asc'
                ? 'ascending'
                : difficultySorted === 'desc'
                  ? 'descending'
                  : 'none'
            }
          >
            Difficulty
          </TableHead>
          <TableHead
            width={148}
            sortable
            sorted={acceptanceSorted}
            onSort={() => handleCycleSort('acceptance_desc', 'acceptance_asc')}
            aria-sort={
              acceptanceSorted === 'asc'
                ? 'ascending'
                : acceptanceSorted === 'desc'
                  ? 'descending'
                  : 'none'
            }
          >
            Acceptance Rate
          </TableHead>
          <TableHead className={styles.topicsColumn}>Topics</TableHead>
          <TableHead width={60} align="center">
            Save
          </TableHead>
        </TableRow>
      </TableHeader>

      <TableBody>
        {problems.map((problem, index) => {
          const problemIndex = (page - 1) * limit + index + 1;
          const status = resolveStatus(problem);
          const topicsList = Array.isArray(problem.topics) ? problem.topics : [];
          const acceptanceDisplay = formatProblemAcceptance(problem);
          const isReliable = acceptanceDisplay !== '—';
          const problemId = problem._id || problem.id || problem.slug;

          return (
            <TableRow key={problemId}>
              <TableCell align="center">{renderStatusIcon(status)}</TableCell>

              <TableCell>
                <Link to={`/problems/${problem.slug}`} className={styles.problemLink}>
                  <span className={styles.problemIndex}>{problemIndex}.</span>
                  <span className={styles.problemTitle}>{problem.title}</span>
                </Link>
              </TableCell>

              <TableCell>
                <Badge variant={problem.difficulty?.toLowerCase() || 'tag'}>
                  {problem.difficulty}
                </Badge>
              </TableCell>

              <TableCell>
                {isReliable ? (
                  <span className={styles.acceptanceValue}>{acceptanceDisplay}</span>
                ) : (
                  <Tooltip content="No submission statistics recorded yet" position="top">
                    <span
                      className={styles.acceptanceUnavailable}
                      aria-label="Acceptance rate unavailable"
                    >
                      —
                    </span>
                  </Tooltip>
                )}
              </TableCell>

              <TableCell className={styles.topicsColumn}>
                <div className={styles.topicsList}>
                  {topicsList.slice(0, 3).map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      className={styles.topicTagBtn}
                      onClick={() => onTopicClick?.(tag)}
                      title={`Filter by ${tag}`}
                    >
                      <Badge variant="tag">{tag}</Badge>
                    </button>
                  ))}
                  {topicsList.length > 3 && (
                    <span className={styles.moreTags}>+{topicsList.length - 3}</span>
                  )}
                </div>
              </TableCell>

              <TableCell align="center">
                <button
                  type="button"
                  className={`${styles.bookmarkBtn} ${problem.isBookmarked ? styles.bookmarkActive : ''}`}
                  aria-label={
                    problem.isBookmarked
                      ? `Remove bookmark for ${problem.title}`
                      : `Bookmark ${problem.title}`
                  }
                  title={problem.isBookmarked ? 'Remove bookmark' : 'Bookmark problem'}
                  onClick={() => onToggleBookmark?.(problem._id || problem.id)}
                >
                  <Bookmark size={15} fill={problem.isBookmarked ? 'currentColor' : 'none'} />
                </button>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
