'use client';

/**
 * Run configuration panel and playback controls.
 *
 * Field values are held as a string "draft" so the user can type freely
 * (including transiently invalid input); the draft is parsed and validated
 * with validateConfig() only when an action (Start / Run instantly) is taken.
 * While a run exists the fields are locked - changing configuration requires
 * Reset, which matches the engine rule that a config applies to a whole run.
 */

import { useId, useState } from 'react';
import { FastForward, Pause, Play, RotateCcw, StepForward, Zap } from 'lucide-react';
import { SimulationConfig, ValidationIssue, validateConfig } from '@/lib/simulation/types';
import { SCENARIO_PRESETS } from '@/lib/simulation/scenarios';
import { PlaybackStatus, PLAYBACK_SPEEDS } from '@/hooks/useSimulation';

/** String-typed mirror of SimulationConfig used for uncontrolled-feeling text entry. */
export type ConfigDraft = Record<keyof SimulationConfig, string>;

/** Converts a concrete config (e.g. a preset) into editable draft strings. */
export function configToDraft(config: SimulationConfig): ConfigDraft {
  return {
    durationSec: String(config.durationSec),
    idealCycleSec: String(config.idealCycleSec),
    actualCycleSec: String(config.actualCycleSec),
    rejectProbability: String(config.rejectProbability),
    binCapacity: String(config.binCapacity),
    clearingTimeSec: String(config.clearingTimeSec),
    seed: String(config.seed),
  };
}

/**
 * Parses draft strings back into numbers. Empty fields become NaN so that
 * validateConfig() reports them as invalid rather than silently coercing to 0.
 */
export function draftToConfig(draft: ConfigDraft): SimulationConfig {
  const num = (s: string) => (s.trim() === '' ? NaN : Number(s));
  return {
    durationSec: num(draft.durationSec),
    idealCycleSec: num(draft.idealCycleSec),
    actualCycleSec: num(draft.actualCycleSec),
    rejectProbability: num(draft.rejectProbability),
    binCapacity: num(draft.binCapacity),
    clearingTimeSec: num(draft.clearingTimeSec),
    seed: num(draft.seed),
  };
}

/** Form field definitions: config key, visible label, and tooltip help text. */
const FIELDS: Array<{ key: keyof SimulationConfig; label: string; help: string }> = [
  { key: 'durationSec', label: 'Duration (s)', help: 'Planned run time in simulated seconds' },
  { key: 'idealCycleSec', label: 'Ideal cycle (s)', help: 'Design seconds per unit' },
  { key: 'actualCycleSec', label: 'Actual cycle (s)', help: 'Actual seconds per unit (≥ ideal)' },
  { key: 'rejectProbability', label: 'Reject probability (0–1)', help: 'Chance a unit fails inspection' },
  { key: 'binCapacity', label: 'Bin capacity', help: 'Rejects held before the line stops' },
  { key: 'clearingTimeSec', label: 'Clearing time (s)', help: 'Simulated manual clearing delay' },
  { key: 'seed', label: 'Seed', help: 'Same seed reproduces the same run' },
];

export function ConfigPanel({
  status,
  speed,
  engineErrors,
  onStart,
  onPause,
  onResume,
  onStep,
  onReset,
  onRunInstantly,
  onSetSpeed,
}: {
  status: PlaybackStatus;
  speed: number;
  engineErrors: ValidationIssue[];
  onStart: (config: SimulationConfig) => void;
  onPause: () => void;
  onResume: () => void;
  onStep: () => void;
  onReset: () => void;
  onRunInstantly: (config?: SimulationConfig) => void;
  onSetSpeed: (speed: number) => void;
}) {
  const [draft, setDraft] = useState<ConfigDraft>(() => configToDraft(SCENARIO_PRESETS[0].config));
  const [presetId, setPresetId] = useState<string>(SCENARIO_PRESETS[0].id);
  const [localErrors, setLocalErrors] = useState<ValidationIssue[]>([]);
  const idBase = useId();

  // Panel-side validation errors take precedence over any errors the engine
  // reported (both come from the same validateConfig rules).
  const errors = localErrors.length > 0 ? localErrors : engineErrors;
  const hasActiveRun = status !== 'idle';
  const runLocked = status === 'running' || status === 'paused' || status === 'complete';

  /** Loads a preset's values into the draft and clears stale errors. */
  const applyPreset = (id: string) => {
    const preset = SCENARIO_PRESETS.find((p) => p.id === id);
    setPresetId(id);
    if (preset) {
      setDraft(configToDraft(preset.config));
      setLocalErrors([]);
    }
  };

  /** Parses + validates the draft; invokes the action only when valid. */
  const validateAnd = (fn: (config: SimulationConfig) => void) => {
    const config = draftToConfig(draft);
    const issues = validateConfig(config);
    setLocalErrors(issues);
    if (issues.length === 0) fn(config);
  };

  return (
    <section aria-labelledby={`${idBase}-title`} className="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
      <h2 id={`${idBase}-title`} className="mb-3 text-sm font-bold uppercase tracking-wider text-zinc-400">
        Run configuration
      </h2>

      <div className="mb-3">
        <label htmlFor={`${idBase}-preset`} className="mb-1 block text-xs font-medium text-zinc-400">
          Preset
        </label>
        <select
          id={`${idBase}-preset`}
          value={presetId}
          onChange={(e) => applyPreset(e.target.value)}
          className="w-full rounded border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-sm text-zinc-100 focus:border-amber-500 focus:outline-none"
        >
          {SCENARIO_PRESETS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <p className="mt-1 text-xs text-zinc-400">{SCENARIO_PRESETS.find((p) => p.id === presetId)?.description}</p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {FIELDS.map((f) => {
          const fieldError = errors.find((e) => e.field === f.key);
          return (
            <div key={f.key} className={f.key === 'seed' ? 'col-span-2' : ''}>
              <label htmlFor={`${idBase}-${f.key}`} className="mb-0.5 block text-xs font-medium text-zinc-400">
                {f.label}
              </label>
              <input
                id={`${idBase}-${f.key}`}
                type="number"
                inputMode="decimal"
                step="any"
                value={draft[f.key]}
                onChange={(e) => {
                  setDraft({ ...draft, [f.key]: e.target.value });
                  setPresetId('');
                }}
                disabled={runLocked}
                aria-invalid={!!fieldError}
                aria-describedby={fieldError ? `${idBase}-${f.key}-err` : undefined}
                title={f.help}
                className="w-full rounded border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-sm text-zinc-100 focus:border-amber-500 focus:outline-none disabled:opacity-50"
              />
              {fieldError && (
                <p id={`${idBase}-${f.key}-err`} className="mt-0.5 text-xs text-red-400" role="alert">
                  {fieldError.message}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {runLocked && (
        <p className="mt-2 text-xs text-zinc-400">
          Configuration is locked during a run. Reset to edit and start a new run.
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {!hasActiveRun && (
          <button type="button" onClick={() => validateAnd(onStart)} className="btn-primary">
            <Play className="h-4 w-4" aria-hidden /> Start
          </button>
        )}
        {status === 'running' && (
          <button type="button" onClick={onPause} className="btn-secondary">
            <Pause className="h-4 w-4" aria-hidden /> Pause
          </button>
        )}
        {status === 'paused' && (
          <>
            <button type="button" onClick={onResume} className="btn-primary">
              <Play className="h-4 w-4" aria-hidden /> Resume
            </button>
            <button type="button" onClick={onStep} className="btn-secondary">
              <StepForward className="h-4 w-4" aria-hidden /> Step
            </button>
            <button type="button" onClick={() => onRunInstantly()} className="btn-secondary">
              <Zap className="h-4 w-4" aria-hidden /> Finish instantly
            </button>
          </>
        )}
        {status === 'idle' && (
          <button type="button" onClick={() => validateAnd(onRunInstantly)} className="btn-secondary">
            <Zap className="h-4 w-4" aria-hidden /> Run instantly
          </button>
        )}
        {hasActiveRun && (
          <button type="button" onClick={onReset} className="btn-secondary">
            <RotateCcw className="h-4 w-4" aria-hidden /> Reset
          </button>
        )}
      </div>

      <div className="mt-3">
        <label htmlFor={`${idBase}-speed`} className="mb-1 flex items-center gap-1 text-xs font-medium text-zinc-400">
          <FastForward className="h-3.5 w-3.5" aria-hidden /> Playback speed
        </label>
        <div role="group" aria-label="Playback speed" className="flex flex-wrap gap-1">
          {PLAYBACK_SPEEDS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => onSetSpeed(s)}
              aria-pressed={speed === s}
              className={`rounded border px-2 py-1 text-xs font-mono ${
                speed === s
                  ? 'border-amber-500 bg-amber-500/20 text-amber-300'
                  : 'border-zinc-700 bg-zinc-950 text-zinc-400 hover:border-zinc-500'
              }`}
            >
              {s}×
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
