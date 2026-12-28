import React from 'react';
import { BookOpen, Github, Library } from 'lucide-react';
import type { Screen } from '../types';

export const GITHUB_REPO_URL = 'https://github.com/abshawn/bookRecs';

interface HeaderProps {
  screen: Screen;
  recordCount: number;
  onNavigate: (s: Screen) => void;
}

export const Header: React.FC<HeaderProps> = ({ screen, recordCount, onNavigate }) => {
  const isArchive = screen === 'archive' || screen === 'honorWall';

  return (
    <header className="site-header">
      <div className="site-header-inner">
        <button className="brand" onClick={() => onNavigate('home')} aria-label="返回首页">
          <span className="brand-seal">荐</span>
          <span className="brand-text">
            <span className="brand-name">荐书 BookRecs</span>
            <span className="brand-sub">我来推荐一本书 · Let me recommend a book</span>
          </span>
        </button>

        <nav className="nav-links" aria-label="主导航">
          <button
            className={`nav-btn ${!isArchive ? 'active' : ''}`}
            onClick={() => onNavigate('home')}
          >
            <BookOpen size={15} />
            <span>荐书</span>
          </button>
          <button
            className={`nav-btn ${isArchive ? 'active' : ''}`}
            onClick={() => onNavigate('archive')}
          >
            <Library size={15} />
            <span>档案</span>
            {recordCount > 0 && <span className="nav-badge">{recordCount}</span>}
          </button>
          <a
            className="nav-btn"
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="访问 GitHub 仓库 bookRecs"
            title="GitHub · abshawn/bookRecs"
          >
            <Github size={16} />
          </a>
        </nav>
      </div>
    </header>
  );
};
