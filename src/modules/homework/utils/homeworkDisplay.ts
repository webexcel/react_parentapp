import { Homework } from '../types/homework.types';
import { parseLocalDate, daysFromToday } from '../../../core/utils/dates';

/** '4 Dec'. Local-midnight parse: a bare 'YYYY-MM-DD' via new Date() is UTC
 * midnight and would print the previous day at a negative UTC offset. */
export const formatHomeworkDate = (dateString: string) => {
  const date = parseLocalDate(dateString);
  if (!date) return '';
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};

/** Badge text: 'Completed', 'Pending' (no due date), or time left to the due date. */
export const getHomeworkBadgeLabel = (homework: Homework) => {
  if (homework.status === 'completed') return 'Completed';
  // No due date from the API: dueDate is only the posted date
  if (homework.hasDueDate === false) return 'Pending';
  // daysFromToday anchors both ends to local midnight, so 'Due today' works
  // all day instead of reading as '1 day left' after midnight.
  const diffDays = daysFromToday(homework.dueDate);
  if (diffDays === null) return '';
  if (diffDays < 0) return 'Overdue';
  if (diffDays === 0) return 'Due today';
  if (diffDays === 1) return 'Due tomorrow';
  return `${diffDays} days left`;
};

export const getHomeworkStatusVariant = (status: Homework['status']) => {
  switch (status) {
    case 'overdue': return 'error' as const;
    case 'completed': return 'success' as const;
    default: return 'warning' as const;
  }
};
