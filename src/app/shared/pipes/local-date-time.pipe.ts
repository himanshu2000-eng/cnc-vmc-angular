import { Pipe, PipeTransform } from '@angular/core';
import { formatLocalDateTime } from '../utils/date.util';

/**
 * Displays an API UTC datetime in the browser's local timezone.
 *
 * Usage:
 *   {{ item.createdDate | localDateTime }}
 *   {{ item.createdDate | localDateTime:'dd-MM-yyyy hh:mm a' }}
 *   {{ item.dateLabel | localDateTime:'dd-MM-yyyy' }}
 *   {{ item.move_date | localDateTime:'d MMM, yyyy' }}  → 1 Aug, 2026
 *
 * Null, undefined, empty, and invalid values render as an empty string.
 */
@Pipe({
  name: 'localDateTime',
  standalone: false,
})
export class LocalDateTimePipe implements PipeTransform {
  transform(
    utcDateTime: Date | string | null | undefined,
    formatPattern = 'dd-MM-yyyy hh:mm a',
  ): string {
    return formatLocalDateTime(utcDateTime, formatPattern);
  }
}
