import { useState } from 'react';
import { pickText, type UIStrings } from '../data/ui';
import type { Lang, Lesson } from '../types/content';
import { IconCheck, IconClose, IconHelp } from './Icons';

export interface QuizCardProps {
  lesson: Lesson;
  lang: Lang;
  t: UIStrings;
  completed: boolean;
  onComplete: (lessonId: string) => void;
}

function letterAt(index: number): string {
  return String.fromCharCode(65 + index);
}

export function QuizCard({ lesson, lang, t, completed, onComplete }: QuizCardProps) {
  const [choice, setChoice] = useState<number | null>(null);
  const quiz = lesson.quiz;
  const answered = choice !== null;
  const isCorrect = choice === quiz.answer;

  const selectOption = (index: number) => {
    setChoice(index);
    onComplete(lesson.id);
  };

  return (
    <section className="panel quiz-card" aria-labelledby="quiz-title">
      <header className="panel-head quiz-card__head">
        <div className="panel-head__title">
          <span className="panel-icon panel-icon--accent" aria-hidden="true">
            <IconHelp size={18} />
          </span>
          <div>
            <p className="eyebrow">{t.quiz.eyebrow}</p>
            <h2 id="quiz-title" className="panel-title">
              {t.quiz.title}
            </h2>
          </div>
        </div>
        {completed ? (
          <span className="done-badge">
            <IconCheck size={13} />
            {t.quiz.completed}
          </span>
        ) : null}
      </header>

      <p className="quiz-question">{pickText(quiz.question, lang)}</p>

      <div className="quiz-options" role="group" aria-label={t.quiz.title}>
        {quiz.options.map((option, index) => {
          const letter = letterAt(index);
          let stateClass = '';
          if (answered) {
            if (index === quiz.answer) stateClass = 'is-correct';
            else if (index === choice) stateClass = 'is-wrong';
            else stateClass = 'is-dim';
          }
          return (
            <button
              key={index}
              type="button"
              className={`quiz-option ${stateClass}`}
              onClick={() => selectOption(index)}
              aria-pressed={choice === index}
              aria-label={t.quiz.option
                .replace('{letter}', letter)
                .replace('{text}', pickText(option, lang))}
            >
              <span className="quiz-option__letter">{letter}</span>
              <span className="quiz-option__text">{pickText(option, lang)}</span>
              {answered && index === quiz.answer ? (
                <IconCheck size={16} className="quiz-option__mark" />
              ) : null}
              {answered && index === choice && index !== quiz.answer ? (
                <IconClose size={15} className="quiz-option__mark" />
              ) : null}
            </button>
          );
        })}
      </div>

      <p className="quiz-hint">{t.quiz.hint}</p>

      {answered ? (
        <div
          className={`quiz-feedback ${isCorrect ? 'is-correct' : 'is-wrong'}`}
          role="status"
          aria-live="polite"
        >
          <div className="quiz-feedback__head">
            <span className="quiz-feedback__title">
              {isCorrect ? t.quiz.correct : t.quiz.incorrect}
            </span>
            <button type="button" className="quiz-retry" onClick={() => setChoice(null)}>
              {t.quiz.retry}
            </button>
          </div>
          {!isCorrect ? (
            <p className="quiz-feedback__answer">
              {t.quiz.answerIs.replace('{letter}', letterAt(quiz.answer))}
            </p>
          ) : null}
          <p className="quiz-feedback__label">{t.quiz.explanation}</p>
          <p className="quiz-feedback__text">{pickText(quiz.explanation, lang)}</p>
        </div>
      ) : null}
    </section>
  );
}
