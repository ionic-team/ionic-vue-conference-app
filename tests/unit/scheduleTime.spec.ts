import { describe, expect, it } from 'vitest';

import { formatDate, formatDayLong, formatDayRange, formatDayShort, formatTime } from '@/util/scheduleTime';

describe('formatTime', () => {
  it('formats a time as a lowercase clock time with a regular space', () => {
    expect(formatTime('2047-05-15T08:00:00-05:00', 'America/Chicago')).toBe('8:00 am');
    expect(formatTime('2047-05-15T09:45:00-05:00', 'America/Chicago')).toBe('9:45 am');
    expect(formatTime('2047-05-15T12:00:00-05:00', 'America/Chicago')).toBe('12:00 pm');
    expect(formatTime('2047-05-15T15:30:00-05:00', 'America/Chicago')).toBe('3:30 pm');
  });

  it('shows the time in the given time zone', () => {
    expect(formatTime('2047-05-15T13:00:00Z', 'America/Chicago')).toBe('8:00 am');
    expect(formatTime('2047-05-15T08:00:00-05:00', 'America/New_York')).toBe('9:00 am');
  });

  it('formats the clock time on a 24-hour clock', () => {
    expect(formatTime('2047-05-15T08:00:00-05:00', 'America/Chicago', true)).toBe('08:00');
    expect(formatTime('2047-05-15T15:30:00-05:00', 'America/Chicago', true)).toBe('15:30');
    expect(formatTime('2047-05-15T00:00:00-05:00', 'America/Chicago', true)).toBe('00:00');
  });
});

describe('formatDayShort', () => {
  it('formats a calendar date as a short weekday and day', () => {
    expect(formatDayShort('2047-05-15')).toBe('Wed 15');
    expect(formatDayShort('2047-05-16')).toBe('Thu 16');
    expect(formatDayShort('2047-05-17')).toBe('Fri 17');
  });
});

describe('formatDayRange', () => {
  it('formats days in one month as a single range', () => {
    expect(formatDayRange('2047-05-15', '2047-05-17')).toBe('May 15–17, 2047');
  });

  it('formats a single day without a range', () => {
    expect(formatDayRange('2047-05-15', '2047-05-15')).toBe('May 15, 2047');
  });

  it('names both months when the days cross into the next month', () => {
    expect(formatDayRange('2047-05-30', '2047-06-01')).toBe('May 30 – June 1, 2047');
  });

  it('names both years when the days cross into the next year', () => {
    expect(formatDayRange('2047-12-31', '2048-01-02')).toBe('December 31, 2047 – January 2, 2048');
  });
});

describe('formatDate', () => {
  it('formats the day of a date-time with its weekday and month', () => {
    expect(formatDate('2047-05-16T10:00:00-05:00', 'America/Chicago')).toBe('Thursday, May 16');
  });

  it('uses the day in the given time zone', () => {
    // 3 am UTC on Friday is still Thursday evening in Chicago.
    expect(formatDate('2047-05-17T03:00:00Z', 'America/Chicago')).toBe('Thursday, May 16');
    expect(formatDate('2047-05-17T03:00:00Z', 'UTC')).toBe('Friday, May 17');
  });
});

describe('formatDayLong', () => {
  it('formats a calendar date as the full weekday, month and day', () => {
    expect(formatDayLong('2047-05-15')).toBe('Wednesday, May 15');
    expect(formatDayLong('2047-05-16')).toBe('Thursday, May 16');
  });
});
