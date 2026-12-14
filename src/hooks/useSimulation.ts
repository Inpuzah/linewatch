'use client';

/**
 * Client-side playback for the pure simulation engine.
 *
 * All domain logic lives in the engine; this hook only maps wall-clock
 * ticks onto simulated seconds. One interval at most is ever active
 * (created/cleaned in a single effect), and it is cleared on unmount.
 * Pausing stops the interval, so simulated time cannot advance while paused.
 */

import { useCallback, useEffect, useReducer } from 'react';
import {
  advanceTo,
  createInitialState,
  reset as resetEngine,
  runToCompletion,
  stepNextEvent,
} from '@/lib/simulation/engine';
import { SimulationConfig, SimulationState, validateConfig, ValidationIssue } from '@/lib/simulation/types';

export type PlaybackStatus = 'idle' | 'running' | 'paused' | 'complete';

export const PLAYBACK_SPEEDS = [1, 2, 5, 10, 30, 60] as const;

interface PlaybackState {
  sim: SimulationState | null;
  status: PlaybackStatus;
  speed: number;
  configErrors: ValidationIssue[];
}

type Action =
  | { type: 'START'; config: SimulationConfig }
  | { type: 'CONFIG_INVALID'; issues: ValidationIssue[] }
  | { type: 'PAUSE' }
  | { type: 'RESUME' }
  | { type: 'TICK' }
  | { type: 'STEP' }
  | { type: 'RUN_INSTANTLY'; config?: SimulationConfig }
  | { type: 'RESET' }
  | { type: 'SET_SPEED'; speed: number };

const initial: PlaybackState = { sim: null, status: 'idle', speed: 1, configErrors: [] };

function withStatus(sim: SimulationState, fallback: PlaybackStatus): PlaybackState['status'] {
  return sim.lineState === 'COMPLETE' ? 'complete' : fallback;
}

function reducer(state: PlaybackState, action: Action): PlaybackState {
  switch (action.type) {
    case 'START': {
      const issues = validateConfig(action.config);
      if (issues.length > 0) return { ...state, configErrors: issues };
      return { ...state, sim: createInitialState(action.config), status: 'running', configErrors: [] };
    }
    case 'CONFIG_INVALID':
      return { ...state, configErrors: action.issues };
    case 'PAUSE':
      return state.status === 'running' ? { ...state, status: 'paused' } : state;
    case 'RESUME':
      return state.status === 'paused' && state.sim ? { ...state, status: 'running' } : state;
    case 'TICK': {
      if (!state.sim || state.status !== 'running') return state;
      const sim = advanceTo(state.sim, state.sim.timeSec + 1);
      return { ...state, sim, status: withStatus(sim, 'running') };
    }
    case 'STEP': {
      if (!state.sim || state.status === 'running') return state;
      const sim = stepNextEvent(state.sim);
      return { ...state, sim, status: withStatus(sim, 'paused') };
    }
    case 'RUN_INSTANTLY': {
      if (action.config) {
        const issues = validateConfig(action.config);
        if (issues.length > 0) return { ...state, configErrors: issues };
        return { ...state, sim: runToCompletion(createInitialState(action.config)), status: 'complete', configErrors: [] };
      }
      if (!state.sim || state.sim.lineState === 'COMPLETE') return state;
      const sim = runToCompletion(state.sim);
      return { ...state, sim, status: 'complete' };
    }
    case 'RESET':
      return state.sim ? { ...state, sim: resetEngine(state.sim), status: 'idle', configErrors: [] } : state;
    case 'SET_SPEED':
      return { ...state, speed: action.speed };
    default:
      return state;
  }
}

export interface UseSimulation {
  sim: SimulationState | null;
  status: PlaybackStatus;
  speed: number;
  configErrors: ValidationIssue[];
  start: (config: SimulationConfig) => void;
  pause: () => void;
  resume: () => void;
  step: () => void;
  runInstantly: (config?: SimulationConfig) => void;
  reset: () => void;
  setSpeed: (speed: number) => void;
}

export function useSimulation(): UseSimulation {
  const [state, dispatch] = useReducer(reducer, initial);

  // Single timer effect: re-created when running/speed changes, cleared on
  // pause, completion, and unmount. One simulated second per tick.
  useEffect(() => {
    if (state.status !== 'running') return;
    const intervalMs = Math.max(1000 / state.speed, 16);
    const id = window.setInterval(() => dispatch({ type: 'TICK' }), intervalMs);
    return () => window.clearInterval(id);
  }, [state.status, state.speed]);

  const start = useCallback((config: SimulationConfig) => dispatch({ type: 'START', config }), []);
  const pause = useCallback(() => dispatch({ type: 'PAUSE' }), []);
  const resume = useCallback(() => dispatch({ type: 'RESUME' }), []);
  const step = useCallback(() => dispatch({ type: 'STEP' }), []);
  const runInstantly = useCallback((config?: SimulationConfig) => dispatch({ type: 'RUN_INSTANTLY', config }), []);
  const reset = useCallback(() => dispatch({ type: 'RESET' }), []);
  const setSpeed = useCallback((speed: number) => dispatch({ type: 'SET_SPEED', speed }), []);

  return {
    sim: state.sim,
    status: state.status,
    speed: state.speed,
    configErrors: state.configErrors,
    start,
    pause,
    resume,
    step,
    runInstantly,
    reset,
    setSpeed,
  };
}
