import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { newId } from '../domain/ids';
import { removeSubtask, restoreSubtask, setSubtaskOnce, type RemoveScope } from '../domain/subtasks';
import type { Subtask } from '../domain/types';
import paper from './Dialog.module.css';
import { HandPicks } from './HandPicks';
import { FieldError } from './PaperForm';
import { RowArrow } from './SchedulePickers';
import styles from './SubtaskEditor.module.css';

const STEP_PLACEHOLDER = 'Describe the step';

const REPEAT_OPTIONS = [
  { value: 'every', label: 'Every time' },
  { value: 'once', label: 'This time' },
] as const;

/**
 * Edits a task's list of steps, one per line of the task form. Each step is for every time or
 * for this time only; its arrow opens its options under it: "Every time · This time", and
 * "remove step…", which offers to skip it just this time (it comes back next time) or delete
 * it for good. "+ add step" and Enter insert an empty step (matching the one above) and focus
 * it; steps left blank are dropped when the task is saved.
 */
export function SubtaskEditor({
  subtasks,
  onChange,
  openId,
  onToggle,
  error,
}: {
  subtasks: Subtask[];
  onChange: (subtasks: Subtask[]) => void;
  /** The step whose options are open, if any: one thing is open at a time on the form. */
  openId: string | null;
  onToggle: (id: string) => void;
  error?: string;
}) {
  const labelId = useId();
  const inputs = useRef(new Map<string, HTMLInputElement>());
  const pendingFocus = useRef<string | null>(null);

  // focus a newly inserted row once it has rendered
  useEffect(() => {
    if (pendingFocus.current) {
      inputs.current.get(pendingFocus.current)?.focus();
      pendingFocus.current = null;
    }
  });

  /** Inserts an empty step at `index`, for this time only if the step before it is. */
  function insertAt(index: number) {
    const above = subtasks.slice(0, index).findLast((s) => !s.skipped);
    const step: Subtask = { id: newId(), title: '', done: false };
    if (above?.once) step.once = true;
    pendingFocus.current = step.id;
    onChange([...subtasks.slice(0, index), step, ...subtasks.slice(index)]);
  }

  function rename(id: string, title: string) {
    onChange(subtasks.map((s) => (s.id === id ? { ...s, title } : s)));
  }

  function remove(index: number, scope: RemoveScope) {
    const step = subtasks[index];
    const previous = subtasks.slice(0, index).findLast((s) => !s.skipped);
    if (previous) pendingFocus.current = previous.id;
    if (openId === step.id) onToggle(step.id);
    onChange(removeSubtask(subtasks, step.id, scope));
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>, index: number) {
    if (event.key === 'Enter') {
      // Enter adds the next step instead of submitting the form
      event.preventDefault();
      insertAt(index + 1);
    } else if (event.key === 'Backspace' && subtasks[index].title === '') {
      event.preventDefault();
      remove(index, 'every-time');
    }
  }

  return (
    <div role="group" aria-labelledby={labelId} aria-describedby={error ? `${labelId}-error` : undefined}>
      <span id={labelId} className={paper.label}>
        Steps <span className={paper.optional}>(optional)</span>
      </span>
      {subtasks.length > 0 && (
        <ul className={styles.list}>
          {subtasks.map((subtask, index) =>
            subtask.skipped ? (
              <li key={subtask.id} className={`${paper.line} ${styles.skipped}`}>
                <span className={styles.skippedTitle}>{subtask.title}</span>
                <span className={styles.skippedNote}>skipped this time</span>
                <button
                  type="button"
                  className={styles.restore}
                  aria-label={`Restore “${subtask.title}”`}
                  onClick={() => onChange(restoreSubtask(subtasks, subtask.id))}
                >
                  restore
                </button>
              </li>
            ) : (
              <li key={subtask.id}>
                <div className={`${paper.line} ${styles.step}`}>
                  <label className={styles.stepText}>
                    {/* as wide as its text, so "(this time)" follows it */}
                    <span className={styles.sizer} data-value={subtask.title || STEP_PLACEHOLDER}>
                      <input
                        ref={(el) => {
                          if (el) inputs.current.set(subtask.id, el);
                          else inputs.current.delete(subtask.id);
                        }}
                        className={styles.title}
                        size={1}
                        value={subtask.title}
                        placeholder={STEP_PLACEHOLDER}
                        aria-label={`Step ${index + 1}`}
                        onChange={(e) => rename(subtask.id, e.target.value)}
                        onKeyDown={(e) => handleKeyDown(e, index)}
                      />
                    </span>
                    {subtask.once && <span className={styles.onceTag}>(this time)</span>}
                  </label>
                  <button
                    type="button"
                    className={`${styles.optionsButton} ${openId === subtask.id ? styles.open : ''}`}
                    aria-label={`Options for step ${index + 1}`}
                    aria-expanded={openId === subtask.id}
                    onClick={() => onToggle(subtask.id)}
                  >
                    <RowArrow />
                  </button>
                </div>
                {openId === subtask.id && (
                  <StepOptions
                    step={subtask}
                    index={index}
                    onRepeatChange={(once) => onChange(setSubtaskOnce(subtasks, subtask.id, once))}
                    onRemove={(scope) => remove(index, scope)}
                  />
                )}
              </li>
            ),
          )}
        </ul>
      )}
      <div className={paper.line}>
        <button type="button" className={styles.addStep} onClick={() => insertAt(subtasks.length)}>
          + add step
        </button>
      </div>
      {error && <FieldError id={`${labelId}-error`}>{error}</FieldError>}
    </div>
  );
}

/** A step's options, under it: every time or this time, and removing it. */
function StepOptions({
  step,
  index,
  onRepeatChange,
  onRemove,
}: {
  step: Subtask;
  index: number;
  onRepeatChange: (once: boolean) => void;
  onRemove: (scope: RemoveScope) => void;
}) {
  const [removing, setRemoving] = useState(false);
  // a step for this time only goes either way, so skipping it is the same as deleting it
  const canSkip = !step.once && step.title.trim() !== '';
  return (
    <div className={styles.options}>
      <HandPicks
        label={`Repeat step ${index + 1}`}
        options={REPEAT_OPTIONS}
        value={step.once ? 'once' : 'every'}
        onChange={(value) => onRepeatChange(value === 'once')}
      />
      <div className={paper.line}>
        <button
          type="button"
          className={styles.removeToggle}
          aria-expanded={removing}
          onClick={() => setRemoving(!removing)}
        >
          remove step…
        </button>
      </div>
      {removing && (
        <div className={styles.removeChoices} role="group" aria-label={`Remove “${step.title}”`}>
          {canSkip && (
            <div className={paper.line}>
              <button type="button" className={styles.skip} onClick={() => onRemove('this-time')}>
                skip this time
              </button>
              <span className={styles.comesBack}>(comes back next time)</span>
            </div>
          )}
          <div className={paper.line}>
            <button type="button" className={styles.deleteForGood} onClick={() => onRemove('every-time')}>
              delete for good
            </button>
          </div>
        </div>
      )}
      <div className={paper.blank} />
    </div>
  );
}
