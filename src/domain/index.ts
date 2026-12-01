/**
 * The Gekkabijin domain layer — public API (Stage B, WO-02).
 *
 * Pure TypeScript: no React, no DOM, no storage, no network, no filesystem,
 * no hidden global state, no implicit current-date reads inside the
 * deterministic calculation functions. Everything a screen will eventually
 * need is derived from records plus explicitly passed context (today,
 * interaction state, conflict state).
 *
 * Import surface for the future application state layer (Stage D):
 *  - records and validation: `types`, `localDate`, `validation`
 *  - association, pairing, conflicts: `pairing`
 *  - lifecycle and episodes: `observations`
 *  - statistics and estimates: `estimate`
 *  - the combined view: `deriveCycleView`
 *  - boundary questions and interaction state: `questions`, `answers`
 *  - follow-up derivation: `reminders`
 */

export * from './localDate';
export * from './types';
export * from './validation';
export * from './observations';
export * from './pairing';
export * from './estimate';
export * from './cycle';
export * from './questions';
export * from './answers';
export * from './reminders';
