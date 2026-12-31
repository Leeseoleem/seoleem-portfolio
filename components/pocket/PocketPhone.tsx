'use client';

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useClock } from '@/components/desk/surfaces/use-clock';
import { about } from '@/lib/desk/content/about';
import { links } from '@/lib/desk/links';
import { MenuIcon, Tile, type IconName } from './MenuIcon';
import { Portrait } from './Portrait';

type AppId = 'about' | 'contact' | 'help';

/** 프로젝트와 디자인, 이력서는 방의 물건이 맡는다. 폰에는 사람에 대한 것과 조작법만 둔다 */
const apps: readonly { id: AppId; label: string; hint: string; icon: IconName }[] = [
  { id: 'about', label: '소개', hint: '어떻게 개발하는지', icon: 'about' },
  { id: 'contact', label: '연락처', hint: '이메일과 링크', icon: 'phone' },
  { id: 'help', label: '조작법', hint: '방을 둘러보는 법', icon: 'help' },
];

const contacts: readonly { label: string; value: string; href: string; icon: IconName }[] = [
  { label: '이메일', value: links.email.replace('mailto:', ''), href: links.email, icon: 'phone' },
  { label: 'GitHub', value: '코드 보기', href: links.github, icon: 'github' },
  { label: 'velog', value: '글 보기', href: links.velog, icon: 'velog' },
  { label: 'LinkedIn', value: '프로필 보기', href: links.linkedin, icon: 'linkedin' },
];

/** 할 일과 그때 누르는 것들. 누르는 것은 하나씩 키 모양으로 그린다 */
const controls: Record<'keyboard' | 'touch', readonly (readonly [string, readonly string[]])[]> = {
  keyboard: [
    ['걷기', ['WASD', '방향키', '바닥 클릭']],
    ['보기, 말 걸기', ['Space', 'Enter', '클릭']],
    ['시점 돌리기', ['누른 채 끌기']],
    ['확대, 축소', ['마우스 휠']],
    ['닫기', ['Esc']],
  ],
  touch: [
    ['걷기', ['십자 키', '바닥 터치']],
    ['보기, 말 걸기', ['A', '터치']],
    ['시점 돌리기', ['한 손가락으로 끌기']],
    ['확대, 축소', ['두 손가락']],
    ['처음 시점', ['B']],
  ],
};

/** PC에서 세우는 폰의 높이(px)와 창 위아래에 남기는 자리. 높이는 pocket.css의 .pk-phone__case--upright와 같다 */
const PHONE_HEIGHT = 700;
const PHONE_MARGIN = 24;

function subscribeResize(onChange: () => void) {
  window.addEventListener('resize', onChange);
  return () => window.removeEventListener('resize', onChange);
}

interface PocketPhoneProps {
  touch: boolean;
  /** 처음부터 열어 둘 앱. 없으면 첫 화면이다 */
  start?: AppId;
  onClose: () => void;
}

/** 이름 단추를 누르면 나오는 폰. 소개와 연락처, 조작법을 담는다 */
export function PocketPhone({ touch, start, onClose }: PocketPhoneProps) {
  const { time } = useClock();
  // PC에서는 창이 낮아도 폰 모양이 납작해지지 않게 통째로 줄인다
  const zoom = useSyncExternalStore(
    subscribeResize,
    () => (touch ? 1 : Math.min(1, (window.innerHeight - PHONE_MARGIN) / PHONE_HEIGHT)),
    () => 1,
  );
  const [app, setApp] = useState<AppId | null>(start ?? null);
  // 방에서 바로 연 앱은 첫 화면을 거치지 않고 한 번에 닫는다
  const nested = app !== null && app !== start;
  const shell = useRef<HTMLElement>(null);

  // 화면이 바뀔 때마다 그 화면의 첫 단추로 초점을 옮긴다
  useEffect(() => {
    shell.current?.querySelector<HTMLElement>('[data-first]')?.focus({ preventScroll: true });
  }, [app]);

  useEffect(() => {
    const onEscape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (nested) setApp(null);
      else onClose();
    };
    window.addEventListener('keydown', onEscape);
    return () => window.removeEventListener('keydown', onEscape);
  }, [nested, onClose]);

  const pages: Record<AppId, ReactNode> = {
    about: (
      <>
        <p className="pk-app__lead">{about.heading}</p>
        {about.paragraphs.map((text) => (
          <p key={text}>{text}</p>
        ))}
      </>
    ),
    contact: (
      <ul className="pk-app__list">
        {contacts.map(({ label, value, href, icon }) => (
          <li key={label}>
            <a className="pk-app__row" href={href} target={href.startsWith('mailto:') ? undefined : '_blank'} rel="noopener noreferrer">
              <Tile id={icon} />
              <span className="pk-app__what">
                <strong>{label}</strong>
                <small>{value}</small>
              </span>
              <MenuIcon id="next" />
            </a>
          </li>
        ))}
      </ul>
    ),
    help: (
      <dl className="pk-app__list">
        {controls[touch ? 'touch' : 'keyboard'].map(([what, keys]) => (
          <div key={what} className="pk-app__row">
            <dt>{what}</dt>
            <dd>
              {keys.map((key) => (
                <kbd key={key} className="pk-cap">
                  {key}
                </kbd>
              ))}
            </dd>
          </div>
        ))}
      </dl>
    ),
  };

  const current = apps.find((a) => a.id === app);
  const title = current?.label;
  return (
    <div className="pk-phone" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section ref={shell} className={`pk-phone__case${touch ? '' : ' pk-phone__case--upright'}`} style={{ zoom }} role="dialog" aria-modal="true" aria-label="seoleem 폰">
        <div className="pk-phone__top" aria-hidden="true">
          <i className="pk-phone__lens" />
          <i className="pk-phone__slot" />
        </div>
        <div className={`pk-phone__screen${current ? ` pk-phone__screen--app pk-tone--${current.icon}` : ''}`}>
          <p className="pk-phone__status">
            <span>{time}</span>
            <i className="pk-phone__battery" aria-hidden="true" />
          </p>
          {app ? (
            <article key={app} className="pk-app">
              <header className="pk-app__bar">
                <button type="button" data-first className="pk-app__back" onClick={() => setApp(null)} aria-label="폰 첫 화면으로">
                  <MenuIcon id="back" />
                </button>
                <h2>{title}</h2>
              </header>
              <div className="pk-app__body" tabIndex={0} role="region" aria-label={title}>
                {pages[app]}
              </div>
            </article>
          ) : (
            <div className="pk-home">
              <div className="pk-home__me">
                <Portrait />
                <div>
                  <h2>seoleem</h2>
                  <p>Frontend Developer</p>
                </div>
                <p className="pk-home__hello">{about.heading}</p>
              </div>
              <ul className="pk-home__apps">
                {apps.map(({ id, label, hint, icon }, i) => (
                  <li key={id}>
                    <button type="button" data-first={i ? undefined : true} className="pk-app__row" onClick={() => setApp(id)}>
                      <Tile id={icon} />
                      <span className="pk-app__what">
                        <strong>{label}</strong>
                        <small>{hint}</small>
                      </span>
                      <MenuIcon id="next" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        <button type="button" className="pk-phone__home" onClick={() => (nested ? setApp(null) : onClose())}>
          <MenuIcon id={nested ? 'home' : 'close'} />
          {nested ? '첫 화면' : '방으로'}
        </button>
      </section>
    </div>
  );
}
