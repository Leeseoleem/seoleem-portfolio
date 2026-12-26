'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useClock } from '@/components/desk/surfaces/use-clock';
import { about } from '@/lib/desk/content/about';
import { projectContents } from '@/lib/desk/content/projects';
import { links, projectLinks } from '@/lib/desk/links';
import { RESUME } from '@/lib/desk/xp-apps';
import type { ZoomTarget } from '@/stores/useDeskStore';
import { MenuIcon } from './MenuIcon';
import { Portrait } from './Portrait';

type AppId = 'about' | 'projects' | 'resume' | 'contact' | 'help';

const apps: readonly { id: AppId | 'design'; label: string; icon: ReactNode }[] = [
  { id: 'about', label: '소개', icon: <Glyph d="M12 3.2a4.6 4.6 0 1 1 0 9.2 4.6 4.6 0 0 1 0-9.2Zm0 10.8c4.7 0 8 2.3 8 5.2 0 1-.8 1.8-1.8 1.8H5.8A1.8 1.8 0 0 1 4 19.2C4 16.3 7.3 14 12 14Z" /> },
  { id: 'projects', label: '프로젝트', icon: <MenuIcon id="monitor" /> },
  { id: 'design', label: '디자인', icon: <MenuIcon id="notebook" /> },
  { id: 'resume', label: '이력서', icon: <MenuIcon id="docs" /> },
  { id: 'contact', label: '연락처', icon: <MenuIcon id="phone" /> },
  { id: 'help', label: '조작법', icon: <span aria-hidden="true">?</span> },
];

const contacts = [
  { label: '이메일', value: links.email.replace('mailto:', ''), href: links.email },
  { label: 'GitHub', value: '코드 보기', href: links.github },
  { label: 'velog', value: '글 보기', href: links.velog },
  { label: 'LinkedIn', value: '프로필 보기', href: links.linkedin },
];

const controls = {
  keyboard: [
    ['걷기', 'WASD, 방향키, 바닥 클릭'],
    ['보기, 말 걸기', 'Space, Enter, 물건 클릭'],
    ['시점 돌리기', '누른 채 끌기'],
    ['확대, 축소', '마우스 휠'],
    ['닫기', 'Esc'],
  ],
  touch: [
    ['걷기', '십자 키, 바닥 터치'],
    ['보기, 말 걸기', 'A, 물건 터치'],
    ['시점 돌리기', '한 손가락으로 끌기'],
    ['확대, 축소', '두 손가락'],
    ['처음 시점', 'B'],
  ],
} as const;

function Glyph({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

interface PocketPhoneProps {
  touch: boolean;
  onClose: () => void;
  /** 방의 물건 화면을 연다. 프로젝트를 고르면 컴퓨터에 그 창을 띄운다 */
  onOpen: (target: ZoomTarget, project?: string) => void;
}

/** 이름 단추를 누르면 나오는 폰. 방을 돌아다니지 않고도 소개부터 연락처까지 골라 볼 수 있다 */
export function PocketPhone({ touch, onClose, onOpen }: PocketPhoneProps) {
  const { time } = useClock();
  const [app, setApp] = useState<AppId | null>(null);
  const shell = useRef<HTMLElement>(null);

  // 화면이 바뀔 때마다 그 화면의 첫 단추로 초점을 옮긴다
  useEffect(() => {
    shell.current?.querySelector<HTMLElement>('[data-first]')?.focus({ preventScroll: true });
  }, [app]);

  useEffect(() => {
    const onEscape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (app) setApp(null);
      else onClose();
    };
    window.addEventListener('keydown', onEscape);
    return () => window.removeEventListener('keydown', onEscape);
  }, [app, onClose]);

  const pages: Record<AppId, ReactNode> = {
    about: (
      <>
        <p className="pk-app__lead">{about.heading}</p>
        {about.paragraphs.map((text) => (
          <p key={text}>{text}</p>
        ))}
      </>
    ),
    projects: (
      <ul className="pk-app__list">
        {projectContents.map((project) => {
          const intro = project.pages.find((page) => page.kind === 'intro');
          return (
            <li key={project.id} className="pk-app__card">
              <div className="pk-app__head">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/icons/${project.id}.png`} alt="" />
                <h3>{project.name}</h3>
              </div>
              <p>{intro?.summary}</p>
              <div className="pk-app__acts">
                <button type="button" className="pk-chip pk-chip--on" onClick={() => onOpen('monitor', project.id)}>
                  자세히 보기
                </button>
                {projectLinks[project.id].map((link) => (
                  <a key={link.href} className="pk-chip" href={link.href} target="_blank" rel="noopener noreferrer">
                    {link.label}
                  </a>
                ))}
              </div>
            </li>
          );
        })}
      </ul>
    ),
    resume: (
      <>
        <a className="pk-chip pk-chip--on pk-app__wide" href={RESUME.href} download={RESUME.filename}>
          PDF로 받기
        </a>
        {Array.from({ length: RESUME.pages }, (_, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={i} className="pk-app__sheet" src={RESUME.page(i + 1)} alt={`이력서 ${i + 1}쪽`} loading="lazy" />
        ))}
      </>
    ),
    contact: (
      <ul className="pk-app__list">
        {contacts.map(({ label, value, href }) => (
          <li key={label}>
            <a className="pk-app__row" href={href} target={href.startsWith('mailto:') ? undefined : '_blank'} rel="noopener noreferrer">
              <strong>{label}</strong>
              <span>{value}</span>
            </a>
          </li>
        ))}
      </ul>
    ),
    help: (
      <dl className="pk-app__list">
        {controls[touch ? 'touch' : 'keyboard'].map(([what, how]) => (
          <div key={what} className="pk-app__row">
            <dt>{what}</dt>
            <dd>{how}</dd>
          </div>
        ))}
      </dl>
    ),
  };

  const title = apps.find((a) => a.id === app)?.label;
  return (
    <div className="pk-phone" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section ref={shell} className="pk-phone__case" role="dialog" aria-modal="true" aria-label="seoleem 폰">
        <div className="pk-phone__top" aria-hidden="true">
          <i className="pk-phone__lens" />
          <i className="pk-phone__slot" />
        </div>
        <div className="pk-phone__screen">
          <p className="pk-phone__status">
            <span>{time}</span>
            <span>seoleem</span>
          </p>
          {app ? (
            <article key={app} className="pk-app">
              <header className="pk-app__bar">
                <button type="button" data-first className="pk-app__back" onClick={() => setApp(null)} aria-label="폰 첫 화면으로">
                  <Glyph d="M14.9 4.6a1.7 1.7 0 0 1 0 2.4L9.9 12l5 5a1.7 1.7 0 0 1-2.4 2.4l-6.2-6.2a1.7 1.7 0 0 1 0-2.4l6.2-6.2a1.7 1.7 0 0 1 2.4 0Z" />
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
                {apps.map(({ id, label, icon }, i) => (
                  <li key={id}>
                    <button type="button" data-first={i ? undefined : true} className="pk-home__app" onClick={() => (id === 'design' ? onOpen('notebook') : setApp(id))}>
                      <span className={`pk-home__icon pk-home__icon--${id}`}>{icon}</span>
                      {label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        <button type="button" className="pk-phone__home" onClick={() => (app ? setApp(null) : onClose())}>
          {app ? '첫 화면' : '방으로'}
        </button>
      </section>
    </div>
  );
}
