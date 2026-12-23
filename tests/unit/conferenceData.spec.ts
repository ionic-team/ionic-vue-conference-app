// @vitest-environment node

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

interface DataSession {
  id: string;
  name: string;
  location: string;
  description?: string;
  timeStart: string;
  timeEnd: string;
  categories: string[];
  eventType?: string;
  speakerNames?: string[];
}

interface ConferenceData {
  schedule: { date: string; groups: { time: string; sessions: DataSession[] }[] }[];
  speakers: { name: string }[];
  categories: { name: string }[];
}

const dataPath = fileURLToPath(new URL('../../public/data/data.json', import.meta.url));
const raw = readFileSync(dataPath);
const data = JSON.parse(raw.toString('utf8')) as ConferenceData;

const sessionsWithDay = data.schedule.flatMap((day) =>
  day.groups.flatMap((group) => group.sessions.map((session) => ({ session, date: day.date, groupTime: group.time }))),
);
const sessions = sessionsWithDay.map(({ session }) => session);

const ROOMS = [
  'Madison Ballroom',
  'Lecture Hall',
  'Hall of Ideas E',
  'Hall of Ideas F',
  'Hall of Ideas G',
  'Community Terrace',
  'Grand Terrace',
  'Rooftop Garden',
];
const CATEGORIES = ['Ionic', 'Angular', 'React', 'Vue', 'Design', 'Tooling', 'Community'];
const GENERAL_EVENTS = [
  'Registration and Badge Pickup',
  'Breakfast',
  'Lunch',
  'Coffee Break',
  'Closing Remarks',
  'Welcome Reception',
  'Conference Party',
];
const EVENT_TYPES = ['Registration', 'Food & Drink', 'Break', 'Conference Event', 'Social Event'];

// An ISO 8601 date time with seconds and a UTC offset, e.g. 2027-10-12T07:30:00-05:00
const ISO_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:Z|[+-]\d{2}:\d{2})$/;

describe('conference data', () => {
  it('matches the reviewed fingerprint', () => {
    // The conference data is shared, so this fingerprint changes whenever the data does.
    // Review the new data, then update the hash.
    const hash = createHash('sha256').update(raw).digest('hex');
    expect(hash).toBe('2592e0fec0eaab22b1722a8d78f94dfab8d5720f5318ca6bab689c7b44860621');
  });

  it('lists the known categories by name only', () => {
    expect(data.categories).toEqual(CATEGORIES.map((name) => ({ name })));
  });

  it('has three days with the expected number of sessions', () => {
    expect(data.schedule.map((day) => day.date)).toEqual(['2027-10-12', '2027-10-13', '2027-10-14']);
    expect(data.schedule.map((day) => day.groups.flatMap((group) => group.sessions).length)).toEqual([23, 22, 27]);
  });

  it('schedules the Tuesday design session from 9:30 to 9:55 am', () => {
    expect(sessionsWithDay.find(({ session }) => session.id === '75')).toEqual({
      date: '2027-10-12',
      groupTime: '2027-10-12T09:30:00-05:00',
      session: expect.objectContaining({
        name: 'Designing Cross-Platform Experiences That Feel Native',
        location: 'Hall of Ideas F',
        timeStart: '2027-10-12T09:30:00-05:00',
        timeEnd: '2027-10-12T09:55:00-05:00',
        categories: ['Design'],
        speakerNames: ['Gino Giraffe'],
      }),
    });
    // The design session took the place of the morning coffee break.
    expect(sessions.find((session) => session.id === '5')).toBeUndefined();
    expect(sessionsWithDay.filter(({ session }) => session.timeStart === '2027-10-12T09:30:00-05:00')).toHaveLength(1);
  });

  it('uses categories and event types rather than the old tracks and category fields', () => {
    for (const session of sessions) {
      expect(Object.keys(session), `session ${session.id}`).not.toContain('tracks');
      expect(Object.keys(session), `session ${session.id}`).not.toContain('category');
    }
  });

  it('gives every session an id, a name and a known room', () => {
    expect(sessions.length).toBeGreaterThan(0);
    for (const session of sessions) {
      expect(session.id, JSON.stringify(session)).toBeTruthy();
      expect(session.name.trim(), `session ${session.id}`).not.toBe('');
      expect(ROOMS, `session ${session.id}`).toContain(session.location);
    }
  });

  it('times every session on its day and at its group time, ending after it starts', () => {
    for (const { session, date, groupTime } of sessionsWithDay) {
      const label = `session ${session.id} (${session.name})`;
      expect(session.timeStart, label).toMatch(ISO_DATE_TIME);
      expect(session.timeEnd, label).toMatch(ISO_DATE_TIME);
      expect(Number.isNaN(Date.parse(session.timeStart)), label).toBe(false);
      expect(Number.isNaN(Date.parse(session.timeEnd)), label).toBe(false);
      expect(Date.parse(session.timeEnd), label).toBeGreaterThan(Date.parse(session.timeStart));
      expect(session.timeStart.slice(0, 10), label).toBe(date);
      expect(session.timeEnd.slice(0, 10), label).toBe(date);
      expect(session.timeStart, label).toBe(groupTime);
    }
  });

  it('gives every session a unique positive whole number id', () => {
    const ids = sessions.map((session) => Number(session.id));
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(Number.isInteger(id) && id > 0, `session id ${id}`).toBe(true);
    }
  });

  it('only has the general events without a category, each with a description and an event type', () => {
    const general = sessions.filter((session) => session.categories.length === 0);
    expect([...new Set(general.map((session) => session.name))].sort()).toEqual([...GENERAL_EVENTS].sort());
    for (const session of general) {
      const label = `session ${session.id} (${session.name})`;
      expect(session.description?.trim(), label).toBeTruthy();
      expect(EVENT_TYPES, label).toContain(session.eventType);
    }
  });

  it('puts every other session in exactly one known category and no event type', () => {
    for (const session of sessions.filter((item) => item.categories.length > 0)) {
      const label = `session ${session.id} (${session.name})`;
      expect(session.categories, label).toHaveLength(1);
      expect(CATEGORIES, label).toContain(session.categories[0]);
      expect(session.eventType, label).toBeUndefined();
    }
  });

  it('never books two sessions in the same room at the same time', () => {
    const byRoom = new Map<string, DataSession[]>();
    for (const session of sessions) {
      byRoom.set(session.location, [...(byRoom.get(session.location) ?? []), session]);
    }
    for (const [room, roomSessions] of byRoom) {
      const sorted = [...roomSessions].sort((a, b) => Date.parse(a.timeStart) - Date.parse(b.timeStart));
      for (let index = 1; index < sorted.length; index++) {
        const previous = sorted[index - 1];
        const current = sorted[index];
        expect(
          Date.parse(current.timeStart),
          `${room}: ${previous.name} (${previous.id}) overlaps ${current.name} (${current.id})`,
        ).toBeGreaterThanOrEqual(Date.parse(previous.timeEnd));
      }
    }
  });

  it('names only known speakers', () => {
    const speakerNames = data.speakers.map((speaker) => speaker.name);
    for (const session of sessions) {
      for (const name of session.speakerNames ?? []) {
        expect(speakerNames, `session ${session.id} (${session.name})`).toContain(name);
      }
    }
  });
});
