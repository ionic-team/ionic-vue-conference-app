import type { Mock } from 'vitest';
import { vi } from 'vitest';

// A trimmed-down /data/data.json with the same shape as the real one.
export const conferenceData = {
  timeZone: 'America/Chicago',
  schedule: [
    {
      date: '2047-05-15',
      groups: [
        {
          time: '2047-05-15T08:00:00-05:00',
          sessions: [
            {
              id: '1',
              name: 'Breakfast',
              timeStart: '2047-05-15T08:00:00-05:00',
              timeEnd: '2047-05-15T09:00:00-05:00',
              location: 'Dining Hall',
              categories: ['Community'],
            },
          ],
        },
        {
          time: '2047-05-15T09:15:00-05:00',
          sessions: [
            {
              id: '2',
              name: 'Getting Started with Ionic',
              timeStart: '2047-05-15T09:30:00-05:00',
              timeEnd: '2047-05-15T09:45:00-05:00',
              location: 'Hall 2',
              description: 'Mobile devices and browsers are now advanced enough...',
              speakerNames: ['Ted Turtle'],
              categories: ['Ionic'],
            },
            {
              id: '3',
              name: 'Ionic Tooling',
              timeStart: '2047-05-15T09:45:00-05:00',
              timeEnd: '2047-05-15T10:00:00-05:00',
              location: 'Executive Ballroom',
              speakerNames: ['Rachel Rabbit'],
              categories: ['Tooling'],
            },
            {
              id: '4',
              name: 'University of Ionic',
              timeStart: '2047-05-15T09:15:00-05:00',
              timeEnd: '2047-05-15T09:30:00-05:00',
              location: 'Hall 3',
              speakerNames: ['Ellie Elephant'],
              categories: ['Ionic'],
            },
          ],
        },
        {
          time: '2047-05-15T10:00:00-05:00',
          sessions: [
            {
              id: '5',
              name: 'Migrating to Vue',
              timeStart: '2047-05-15T10:00:00-05:00',
              timeEnd: '2047-05-15T10:15:00-05:00',
              location: 'Hall 1',
              speakerNames: ['Rachel Rabbit', 'Ted Turtle'],
              categories: ['Ionic', 'Vue'],
            },
          ],
        },
      ],
    },
    {
      date: '2047-05-16',
      groups: [
        {
          time: '2047-05-16T09:00:00-05:00',
          sessions: [
            {
              id: '6',
              name: "Keynote: What's Next for Cross-Platform Development",
              timeStart: '2047-05-16T09:00:00-05:00',
              timeEnd: '2047-05-16T10:00:00-05:00',
              location: 'Grand Ballroom A',
              speakerNames: ['Ellie Elephant'],
              categories: ['Ionic'],
            },
          ],
        },
        {
          time: '2047-05-16T12:00:00-05:00',
          sessions: [
            {
              id: '7',
              name: 'Lunch',
              timeStart: '2047-05-16T12:00:00-05:00',
              timeEnd: '2047-05-16T13:00:00-05:00',
              location: 'Dining Hall',
              description: 'Lunch is served in the dining hall.',
              categories: [] as string[],
              eventType: 'Food & Drink',
            },
          ],
        },
      ],
    },
  ],
  speakers: [
    {
      id: '1',
      name: 'Ted Turtle',
      profilePic: '/assets/img/speakers/turtle.jpg',
      twitter: 'ionicframework',
      about: 'Ted is a Turtle.',
      title: 'Software Engineer',
      location: 'Everywhere',
      email: 'ted@example.com',
      phone: '+1-541-754-3010',
    },
    {
      id: '2',
      name: 'Ellie Elephant',
      profilePic: '/assets/img/speakers/elephant.jpg',
    },
    {
      id: '3',
      name: 'Rachel Rabbit',
      profilePic: '/assets/img/speakers/rabbit.jpg',
      title: 'Software Engineer',
    },
  ],
  map: [
    { name: 'Monona Terrace Convention Center', lat: 43.071584, lng: -89.38012, center: true },
    { name: 'Ionic HQ', lat: 43.074395, lng: -89.381056 },
  ],
  categories: [{ name: 'Vue' }, { name: 'Community' }, { name: 'Ionic' }, { name: 'Tooling' }],
};

/* Stubs fetch so every request answers with `body` (a copy of the fixture by default). */
export const stubFetch = (body: unknown = structuredClone(conferenceData), ok = true): Mock => {
  const fetch = vi.fn().mockResolvedValue({
    ok,
    status: ok ? 200 : 500,
    json: () => Promise.resolve(body),
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
};
