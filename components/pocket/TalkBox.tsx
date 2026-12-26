'use client';

import { useEffect, useRef, useState } from 'react';
import { getSound } from '@/lib/desk/sound';
import type { Choice, Talk } from '@/lib/pocket/talks';

/** 카메라가 다가간 뒤 글이 나오기 시작하는 때와, 한 글자씩 찍는 간격(ms) */
const START_DELAY = 480;
const LETTER_DELAY = 26;

const NEXT_KEYS = ['ArrowDown', 'ArrowRight', 'KeyS', 'KeyD'];
const PREV_KEYS = ['ArrowUp', 'ArrowLeft', 'KeyW', 'KeyA'];
const PICK_KEYS = ['Space', 'Enter', 'KeyE'];

interface TalkBoxProps {
  talk: Talk;
  onChoose: (choice: Choice) => void;
}

/** 게임 대사처럼 한 글자씩 뜨는 대화창과 선택지. 글이 다 나오면 첫 선택지에 커서가 놓인다 */
export function TalkBox({ talk, onChoose }: TalkBoxProps) {
  const { name, line, choices } = talk;
  const [count, setCount] = useState(0);
  const list = useRef<HTMLUListElement>(null);
  const done = count >= line.length;

  useEffect(() => {
    if (done) {
      list.current?.querySelector<HTMLElement>('.pk-choice')?.focus({ preventScroll: true });
      return;
    }
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = window.setTimeout(() => setCount(still ? line.length : count + 1), still ? 0 : count ? LETTER_DELAY : START_DELAY);
    return () => window.clearTimeout(timer);
  }, [count, done, line]);

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const items = [...(list.current?.querySelectorAll<HTMLElement>('.pk-choice') ?? [])];
      const here = items.findIndex((item) => item === document.activeElement);
      const step = NEXT_KEYS.includes(e.code) ? 1 : PREV_KEYS.includes(e.code) ? -1 : 0;
      if (step) {
        e.preventDefault();
        if (done) items[(Math.max(here, 0) + step + items.length) % items.length].focus();
      } else if (e.code === 'Escape') {
        items[items.length - 1].click();
      } else if (PICK_KEYS.includes(e.code) && (here >= 0 || !(document.activeElement instanceof HTMLAnchorElement))) {
        // 말을 걸 때 누른 키가 그대로 눌려 있어도 고르지 않는다
        e.preventDefault();
        if (e.repeat) return;
        if (done) items[Math.max(here, 0)].click();
        else setCount(line.length);
      }
    };
    window.addEventListener('keydown', onDown);
    return () => window.removeEventListener('keydown', onDown);
  }, [done, line]);

  const choose = (choice: Choice) => {
    getSound().play('click');
    onChoose(choice);
  };

  return (
    <section className="pk-talk" role="dialog" aria-label={name}>
      <div className="pk-talk__box" onClick={() => setCount(line.length)}>
        <h2 className="pk-talk__name">{name}</h2>
        <p className="pk-sr" role="status">
          {line}
        </p>
        <p className="pk-talk__line" aria-hidden="true">
          {line.slice(0, count)}
          {/* 남은 글자의 자리를 미리 잡아 줄이 바뀌며 흔들리지 않게 한다 */}
          <span className="pk-talk__rest">{line.slice(count)}</span>
        </p>
      </div>
      <ul ref={list} className={`pk-talk__choices${done ? ' pk-talk__choices--on' : ''}`}>
        {choices.map((choice) => (
          <li key={choice.label}>
            {choice.href ? (
              <a className="pk-choice" href={choice.href} download={choice.download} target={choice.download ? undefined : '_blank'} rel="noopener noreferrer" onClick={() => choose(choice)}>
                {choice.label}
              </a>
            ) : (
              <button type="button" className="pk-choice" onClick={() => choose(choice)}>
                {choice.label}
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
