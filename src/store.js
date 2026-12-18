/** tglog-v2 load, save, and a lossless backup round-trip. */

import { DEFAULT_TAPS } from './program.js';

export const KEY = 'tglog-v2';
const memory = { bag: null };

function ls() {
  if (typeof localStorage !== 'undefined') return localStorage;
  if (!memory.bag) memory.bag = new Map();
  return {
    getItem: k => memory.bag.has(k) ? memory.bag.get(k) : null,
    setItem: (k, v) => memory.bag.set(k, String(v)),
    removeItem: k => memory.bag.delete(k)
  };
}

export function blank() {
  return {
    sessions: {}, days: {}, checkins: {}, reviews: {}, tasks: {}, events: {},
    goals: {}, studyplans: {}, coach: {},
    settings: { machines: {}, targets: {}, deloads: [], changes: [], planner: {}, taps: DEFAULT_TAPS.map(t => ({ ...t })), notices: [], armed: {}, coachEdge: true }
  };
}

export function ensure(src) {
  const s = src && typeof src === 'object' && !Array.isArray(src) ? src : {};
  s.sessions ||= {};
  s.days ||= {};
  s.checkins ||= {};
  s.reviews ||= {};
  s.tasks ||= {};
  s.events ||= {};
  s.goals ||= {};
  s.studyplans ||= {};
  s.coach ||= {};
  s.settings ||= {};
  s.settings.machines ||= {};
  s.settings.targets ||= {};
  s.settings.planner ||= {};
  s.settings.armed ||= {};
  if (!Array.isArray(s.settings.deloads)) s.settings.deloads = [];
  if (!Array.isArray(s.settings.changes)) s.settings.changes = [];
  if (!Array.isArray(s.settings.taps)) s.settings.taps = DEFAULT_TAPS.map(t => ({ ...t }));
  if (!Array.isArray(s.settings.notices)) s.settings.notices = [];
  if (s.settings.coachEdge === undefined) s.settings.coachEdge = true;
  return s;
}

export function load() {
  try {
    const raw = ls().getItem(KEY) || ls().getItem('tglog-v1');
    if (!raw) return blank();
    const v = JSON.parse(raw);
    const data = v && v.data && typeof v.data === 'object' ? v.data : v;
    return ensure(data);
  } catch {
    return blank();
  }
}

export function save(state) {
  ls().setItem(KEY, JSON.stringify(state));
}

export function backupEnvelope(state, exported) {
  return { app: 'MP Log', version: 2, exported, data: JSON.parse(JSON.stringify(state)) };
}

export function readBackup(obj) {
  if (!obj || typeof obj !== 'object') return null;
  if (obj.data && typeof obj.data === 'object' && (obj.data.sessions || obj.data.days || obj.data.checkins || obj.data.tasks)) return obj.data;
  if (obj.sessions || obj.days || obj.checkins || obj.tasks) return obj;
  return null;
}

export function dayDoc(state, date) {
  if (!state.days[date]) state.days[date] = { date };
  return state.days[date];
}

export function sessionDoc(state, date, day, week) {
  if (!state.sessions[date]) state.sessions[date] = { date, day, week, ex: {} };
  const s = state.sessions[date];
  if (!s.ex) s.ex = {};
  if (!s.day) s.day = day;
  return s;
}
