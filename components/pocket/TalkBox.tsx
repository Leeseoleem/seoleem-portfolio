'use client';

import { useEffect, useRef, useState } from 'react';
import { play } from '@/lib/pocket/sfx';
import type { Choice, Talk } from '@/lib/pocket/talks';

/** 대화창이 뜬 뒤 글이 나오기 시작하는 때와, 한 글자에 걸리는 시간(ms) */
const START_DELAY = 140;
const LETTER_TIME = 11;
/** 글이 나오는 동안 이 글자 수마다 말소리가 톡톡 난다 */
const BLIP_EVERY = 5;
/** 고를 것이 없는 대사를 다 보여 준 뒤 저절로 닫히는 때(ms) */
const LINGER = 1900;

const NEXT_KEYS = ['ArrowDown', 'ArrowRight', 'KeyS', 'KeyD'];
const PREV_KEYS = ['ArrowUp', 'ArrowLeft', 'KeyW', 'KeyA'];
const PICK_KEYS = ['Space', 'Enter', 'KeyE'];

interface TalkBoxProps {
  talk: Talk;
  onChoose: (choice: Choice) => void;
  onClose: () => void;
}

/** 게임 대사처럼 한 글자씩 뜨는 대화창과 선택지. 글이 다 나오면 첫 선택지에 커서가 놓인다. 선택지가 없으면 잠시 뒤 닫힌다 */
export function TalkBox({ talk, onChoose, onClose }: TalkBoxProps) {
  const { name, line, choices } = talk;
  const [done, setDone] = useState(false);
  const shown = useRef<HTMLSpanElement>(null);
  const rest = useRef<HTMLSpanElement>(null);
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const write = (count: number) => {
      if (shown.current) shown.current.textContent = line.slice(0, count);
      if (rest.current) rest.current.textContent = line.slice(count);
    };
    if (done) {
      write(line.length);
      list.current?.querySelector<HTMLElement>('.pk-choice')?.focus({ preventScroll: true });
      return;
    }
    // 글자 수를 흐른 시간으로 정한다. 화면이 느린 기기에서도 한꺼번에 더 찍을 뿐, 다 나오는 시간은 같다
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const from = performance.now() + (still ? 0 : START_DELAY);
    let frame = 0;
    let blips = 0;
    const tick = () => {
      const count = still ? line.length : Math.floor((performance.now() - from) / LETTER_TIME);
      if (count >= line.length) {
        setDone(true);
        return;
      }
      write(Math.max(0, count));
      if (count >= blips * BLIP_EVERY) {
        blips = Math.floor(count / BLIP_EVERY) + 1;
        play('blip');
      }
      frame = requestAnimationFrame(tick);
    };
    write(0);
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [done, line]);

  useEffect(() => {
    if (!done || choices.length) return;
    const timer = window.setTimeout(onClose, LINGER);
    return () => window.clearTimeout(timer);
  }, [done, choices, onClose]);

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const items = [...(list.current?.querySelectorAll<HTMLElement>('.pk-choice') ?? [])];
      const here = items.findIndex((item) => item === document.activeElement);
      const step = NEXT_KEYS.includes(e.code) ? 1 : PREV_KEYS.includes(e.code) ? -1 : 0;
      if (step) {
        e.preventDefault();
        if (done && items.length) {
          items[(Math.max(here, 0) + step + items.length) % items.length].focus();
          play('tick');
        }
      } else if (e.code === 'Escape') {
        if (items.length) items[items.length - 1].click();
        else onClose();
      } else if (PICK_KEYS.includes(e.code) && (here >= 0 || !(document.activeElement instanceof HTMLAnchorElement))) {
        // 말을 걸 때 누른 키가 그대로 눌려 있어도 고르지 않는다
        e.preventDefault();
        if (e.repeat) return;
        if (!done) setDone(true);
        else if (items.length) items[Math.max(here, 0)].click();
        else onClose();
      }
    };
    window.addEventListener('keydown', onDown);
    return () => window.removeEventListener('keydown', onDown);
  }, [done, onClose]);

  return (
    <section className="pk-talk" role="dialog" aria-label={name}>
      <div className="pk-talk__box" onClick={() => (done && !choices.length ? onClose() : setDone(true))}>
        <h2 className="pk-talk__name">{name}</h2>
        <p className="pk-sr" role="status">
          {line}
        </p>
        <p className="pk-talk__line" aria-hidden="true">
          <span ref={shown} />
          {/* 남은 글자의 자리를 미리 잡아 줄이 바뀌며 흔들리지 않게 한다 */}
          <span ref={rest} className="pk-talk__rest" />
        </p>
        {done && !choices.length && <i className="pk-talk__more" aria-hidden="true" />}
      </div>
      {choices.length > 0 && (
        <ul ref={list} className={`pk-talk__choices${done ? ' pk-talk__choices--on' : ''}`}>
          {choices.map((choice) => (
            <li key={choice.label}>
              {choice.href ? (
                <a className="pk-choice" href={choice.href} target="_blank" rel="noopener noreferrer" onClick={() => onChoose(choice)}>
                  {choice.label}
                </a>
              ) : (
                <button type="button" className="pk-choice" onClick={() => onChoose(choice)}>
                  {choice.label}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
