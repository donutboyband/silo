// Decamp's four subjects for the art engine: what can happen to each, its
// colours, and what has happened so far. DRAFT lists, for Casey to correct.
import type { Entry, Palette } from './compose';

export interface Subject {
  key: string;
  name: string;
  /** the four kinds of thing that add to its picture */
  kinds: [string, string, string, string];
  palette: Palette;
  seed: number;
  start: Entry[];
}

export const subjects: Subject[] = [
  {
    key: 'recording',
    name: 'Decamp Records',
    kinds: ['Studio opened', 'Artist signed', 'Record released', 'Residency finished'],
    palette: {
      night: ['#110a0a', '#1f4c8c', '#8a1c10'],
      warm: ['#d81e0c', '#ff8a1c', '#f9efc4'],
      cool: ['#1a4da6', '#46b4ca', '#eaf5e6'],
      wash: ['#8db4d8', '#a6c6dc', '#ecccb8'],
      petals: ['#fbe3d8', '#f4a688', '#e2532a', '#fff4e4', '#355a86'],
    },
    seed: 3.4,
    start: [
      { kind: 0, name: 'Silo Studios' },
      { kind: 1, name: 'J. Pastel' },
      { kind: 1, name: 'Casey Bruce' },
    ],
  },
  {
    key: 'decamp',
    name: 'Decamp Mag',
    kinds: ['City visited', 'Musician joined', 'EP recorded', 'Issue printed'],
    palette: {
      night: ['#0e0b17', '#4a3ea6', '#6a2c62'],
      warm: ['#a8388c', '#f2a676', '#fff3c2'],
      cool: ['#4a3fc0', '#9f8ef4', '#f2eeff'],
      wash: ['#cabfe2', '#e4d6e2', '#f3e8c2'],
      petals: ['#fffae4', '#efd36e', '#8a76ce', '#f2b69c', '#54438f'],
    },
    seed: 12.6,
    start: [{ kind: 0, name: 'Kalamazoo, Michigan' }],
  },
  {
    key: 'creators',
    name: 'Platforms',
    kinds: ['Platform launched', 'Artist joined', 'Song Seed sent', 'Feature added'],
    palette: {
      night: ['#080f0a', '#1a5c50', '#3f5210'],
      warm: ['#2c8c26', '#b9de3a', '#fcffd8'],
      cool: ['#b44478', '#f297b6', '#fff1ee'],
      wash: ['#c6d4ba', '#dfe7cf', '#b6d0c6'],
      petals: ['#ffffff', '#e8e24e', '#5c982c', '#f4b2c2', '#2a6246'],
    },
    seed: 24.1,
    start: [
      { kind: 0, name: 'Willow' },
      { kind: 0, name: 'Song Seed' },
    ],
  },
  {
    key: 'label',
    name: 'Sandbox',
    kinds: ['Toy launched', 'Song made with one', 'Toy updated', 'Idea started'],
    palette: {
      night: ['#090b19', '#2038cc', '#4e1f80'],
      warm: ['#3a34ea', '#bb8cff', '#fff1fc'],
      cool: ['#e2409a', '#ff9cc4', '#fff3e8'],
      wash: ['#c3ccf0', '#dfd0ee', '#f2d2e0'],
      petals: ['#ffffff', '#f49fd8', '#3a5cf0', '#a68af6', '#2a3a9c'],
    },
    seed: 35.7,
    start: [
      { kind: 0, name: 'Linernotes' },
      { kind: 0, name: 'Maison' },
    ],
  },
];
