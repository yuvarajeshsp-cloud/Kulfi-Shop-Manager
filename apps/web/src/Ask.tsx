import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, Input } from "../../../packages/ui";

// The app's own question box. Browser pop-ups (confirm, prompt) are silently
// blocked in some phone browsers and answer "no", so a button seems dead.
type Question = {
  text: string;
  yes: string;
  // Set when a typed answer of at least three letters is needed.
  typed?: boolean;
  done: (answer: string | null) => void;
};
let show: ((q: Question) => void) | null = null;

export const ask = (text: string, yes: string) =>
  new Promise<boolean>((done) =>
    show
      ? show({ text, yes, done: (a) => done(a != null) })
      : done(window.confirm(text)),
  );
export const askText = (text: string, yes: string) =>
  new Promise<string | null>((done) =>
    show ? show({ text, yes, typed: true, done }) : done(window.prompt(text)),
  );

export function AskHost() {
  const { t } = useTranslation(),
    [question, setQuestion] = useState<Question>(),
    [answer, setAnswer] = useState(""),
    box = useRef<HTMLDialogElement>(null),
    open = useRef<Question>(undefined);
  function finish(value: string | null) {
    const q = open.current;
    open.current = undefined;
    setQuestion(undefined);
    q?.done(value);
  }
  useEffect(() => {
    const host = (q: Question) => {
      // Only one question at a time; an older one counts as "no".
      open.current?.done(null);
      open.current = q;
      setAnswer("");
      setQuestion(q);
    };
    show = host;
    return () => {
      if (show === host) show = null;
      open.current?.done(null);
      open.current = undefined;
    };
  }, []);
  useEffect(() => {
    if (question && !box.current?.open) box.current?.showModal();
  }, [question]);
  if (!question) return null;
  return (
    <dialog
      ref={box}
      className="askBox"
      aria-labelledby="askText"
      onCancel={(e) => {
        e.preventDefault();
        finish(null);
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          e.stopPropagation();
          finish(answer.trim());
        }}
      >
        {question.typed ? (
          <label>
            <span id="askText">{question.text}</span>
            <Input
              required
              autoFocus
              minLength={3}
              maxLength={500}
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
            />
          </label>
        ) : (
          <p id="askText">{question.text}</p>
        )}
        <div className="askButtons">
          <Button
            type="button"
            className="secondary"
            onClick={() => finish(null)}
          >
            {t("back")}
          </Button>
          <Button
            type="submit"
            disabled={question.typed && answer.trim().length < 3}
          >
            {question.yes}
          </Button>
        </div>
      </form>
    </dialog>
  );
}
