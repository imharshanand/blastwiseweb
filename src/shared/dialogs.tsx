import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { create } from 'zustand';

import { maxNameLength } from './designs';

export function Dialog({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => ref.current?.showModal(), []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => {
        // The dialog itself is only hit outside its content.
        if (event.target === ref.current) onClose();
      }}
    >
      <div className="dialog-body">
        <h2 id={titleId}>{title}</h2>
        {children}
      </div>
    </dialog>
  );
}

interface Question {
  readonly title: string;
  readonly action: string;
  readonly message?: string;
  /** Asks for a name, starting with this one. */
  readonly name?: string;
  readonly answer: (value: string | null) => void;
}

const useQuestion = create<{ question: Question | null }>()(() => ({ question: null }));

const ask = (question: Omit<Question, 'answer'>) =>
  new Promise<string | null>((resolve) => {
    useQuestion.setState({
      question: {
        ...question,
        answer: (value) => {
          useQuestion.setState({ question: null });
          resolve(value);
        },
      },
    });
  });

/** The trimmed name, or null if the user cancelled. */
export const askName = (title: string, action: string, name = '') => ask({ title, action, name });

export const askConfirm = async (title: string, message: string, action: string) =>
  (await ask({ title, message, action })) !== null;

const useToast = create<{ message: string | null }>()(() => ({ message: null }));
let toastTimer: ReturnType<typeof setTimeout> | undefined;

export function tell(message: string) {
  clearTimeout(toastTimer);
  useToast.setState({ message });
  toastTimer = setTimeout(() => useToast.setState({ message: null }), 6000);
}

/** Shows what `askName`, `askConfirm` and `tell` ask for. Rendered once. */
export function DialogHost() {
  const { question } = useQuestion();
  const { message } = useToast();
  return (
    <>
      {question && <QuestionDialog question={question} />}
      <div className="toast-area" role="status">
        {message && <p className="toast">{message}</p>}
      </div>
    </>
  );
}

function QuestionDialog({ question }: { question: Question }) {
  const [name, setName] = useState(question.name ?? '');
  const inputId = useId();
  const asksName = question.name !== undefined;
  const value = name.trim();
  return (
    <Dialog title={question.title} onClose={() => question.answer(null)}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!asksName || value) question.answer(value);
        }}
      >
        {question.message && <p>{question.message}</p>}
        {asksName && (
          <div className="field">
            <label htmlFor={inputId}>Name</label>
            <div className="field-box">
              <input
                id={inputId}
                value={name}
                maxLength={maxNameLength}
                autoFocus
                autoComplete="off"
                onChange={(event) => setName(event.target.value)}
              />
            </div>
          </div>
        )}
        <div className="dialog-actions">
          <button type="button" className="button quiet" onClick={() => question.answer(null)}>
            Cancel
          </button>
          <button className="button" disabled={asksName && !value}>
            {question.action}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
