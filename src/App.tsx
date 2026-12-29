import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { AnnualTheme, Book, BookRecord, Draft, RecipientType, Screen } from './types';
import {
  buildQuestionFeedback,
  getRealmInfo,
  getValidityIssues,
  qualityScore,
  questionScore,
} from './rules/evaluation';
import { pickCoverColor, SAMPLE_RECORDS, STARTER_BOOKS } from './services/bookSearch';
import type { CapturedScreenshot } from './services/screenCapture';
import type { ParsedIntent } from './utils/intentParser';
import { downloadJsonBackup } from './utils/backup';
import { GITHUB_REPO_URL, Header } from './components/Header';
import { HomePage } from './pages/HomePage';
import { RecipientPage } from './pages/RecipientPage';
import { BookSearchPage } from './pages/BookSearchPage';
import { ScreenshotOcrPage } from './pages/ScreenshotOcrPage';
import { BookFixPage } from './pages/BookFixPage';
import { ComposePage } from './pages/ComposePage';
import { ReviewPage } from './pages/ReviewPage';
import { HonorPage } from './pages/HonorPage';
import { CardPage } from './pages/CardPage';
import { ArchivePage } from './pages/ArchivePage';
import { HonorWallPage } from './pages/HonorWallPage';

const STORAGE_RECORDS_KEY = 'jianbook_records_v1';
const STORAGE_DRAFT_KEY = 'jianbook_draft_v1';

function loadRecords(): BookRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_RECORDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadDraft(): Draft | null {
  try {
    const raw = localStorage.getItem(STORAGE_DRAFT_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as Draft;
  } catch {
    return null;
  }
}

function todayStr(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export default function App() {
  const [screen, setScreen] = useState<Screen>('home');
  const [theme, setTheme] = useState<AnnualTheme>(null);
  const [recipient, setRecipient] = useState<RecipientType | null>(null);
  const [book, setBook] = useState<Book | null>(null);
  const [bookVerified, setBookVerified] = useState(true);
  const [fixFrom, setFixFrom] = useState<Screen>('bookSearch');
  const [reason, setReason] = useState('');
  const [hasQ, setHasQ] = useState(false);
  const [question, setQuestion] = useState('');
  const [intentText, setIntentText] = useState('');
  const [searchSeed, setSearchSeed] = useState('');
  // Transient screenshot kept strictly in React memory — NEVER written to localStorage
  const [transientShot, setTransientShot] = useState<CapturedScreenshot | null>(null);

  const [records, setRecords] = useState<BookRecord[]>(loadRecords);
  const [draft, setDraft] = useState<Draft | null>(loadDraft);
  const [current, setCurrent] = useState<BookRecord | null>(null);
  const [promoted, setPromoted] = useState(false);
  const [eventEligible, setEventEligible] = useState(false);
  const [showTools, setShowTools] = useState(false);
  const [honorBack, setHonorBack] = useState<Screen>('honor');

  const [toast, setToast] = useState('');
  const toastTimer = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 2400);
  }, []);

  // 持久化记录
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_RECORDS_KEY, JSON.stringify(records));
    } catch {
      showToast('本地存储空间不足，建议移除过大封面图片');
    }
  }, [records]);

  // 自动保存草稿
  useEffect(() => {
    if (screen === 'compose' && (reason.trim() || question.trim() || book)) {
      const nextDraft: Draft = {
        theme,
        recipient,
        book,
        bookVerified,
        reason,
        hasQ,
        question,
        intentText: intentText || undefined,
        updatedAt: new Date().toISOString(),
      };
      setDraft(nextDraft);
      try {
        localStorage.setItem(STORAGE_DRAFT_KEY, JSON.stringify(nextDraft));
      } catch {
        // ignore quota issues during typing
      }
    }
  }, [screen, theme, recipient, book, bookVerified, reason, hasQ, question, intentText]);

  // 切换页面回到顶部，并在离开截图识别页时释放原始截图内存
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    if (screen !== 'screenshotOcr') {
      setTransientShot(null);
    }
  }, [screen]);

  // 评审过渡动画
  useEffect(() => {
    if (screen === 'reviewing') {
      const t = window.setTimeout(() => setScreen('reviewResult'), 1100);
      return () => window.clearTimeout(t);
    }
  }, [screen]);

  function clearDraft() {
    setDraft(null);
    localStorage.removeItem(STORAGE_DRAFT_KEY);
  }

  function resetComposeState() {
    setBook(null);
    setBookVerified(true);
    setReason('');
    setHasQ(false);
    setQuestion('');
    setIntentText('');
    setSearchSeed('');
    setTransientShot(null);
  }

  function startFromIntent(intent: ParsedIntent) {
    setTheme(null);
    setRecipient(intent.recipient || '自己');
    setBook(null);
    setBookVerified(true);
    setReason(intent.reasonHint || '');
    setHasQ(false);
    setQuestion('');
    setIntentText(intent.raw);
    setSearchSeed(intent.title);
    setTransientShot(null);
    setScreen('bookSearch');
  }

  function startGeneral() {
    setTheme(null);
    setRecipient(null);
    resetComposeState();
    setScreen('recipient');
  }

  function startTheme() {
    setTheme('2027');
    setRecipient(null);
    resetComposeState();
    setScreen('recipient');
  }

  function startScene(r: RecipientType) {
    setTheme(null);
    setRecipient(r);
    resetComposeState();
    setScreen('bookSearch');
  }

  function resumeDraft() {
    if (!draft) return;
    setTheme(draft.theme);
    setRecipient(draft.recipient);
    setBook(draft.book);
    setBookVerified(draft.bookVerified);
    setReason(draft.reason);
    setHasQ(draft.hasQ);
    setQuestion(draft.question);
    setIntentText(draft.intentText || '');
    setTransientShot(null);
    setScreen(draft.book ? 'compose' : 'bookSearch');
  }

  function handlePickBook(picked: Book) {
    setBook(picked);
    if (picked.complete) {
      setBookVerified(true);
      setScreen('compose');
    } else {
      setBookVerified(false);
      setFixFrom('bookSearch');
      setScreen('bookFix');
    }
  }

  function handleManualAdd(initialTitle: string) {
    const manual: Book = {
      id: `manual-${Date.now()}`,
      title: initialTitle,
      author: '',
      press: '',
      year: '',
      isbn: '',
      desc: '手动添加的书籍',
      color: pickCoverColor(initialTitle || 'book'),
      source: 'manual',
      complete: false,
    };
    setBook(manual);
    setBookVerified(false);
    setFixFrom('bookSearch');
    setScreen('bookFix');
  }

  function handleConfirmFix(updated: Book) {
    setBook(updated);
    setBookVerified(true);
    setTransientShot(null);
    showToast('书籍信息已确认');
    setScreen('compose');
  }

  function handleScreenshotReady(shot: CapturedScreenshot, queryTitle: string) {
    setSearchSeed(queryTitle);
    setTransientShot(shot);
    setScreen('screenshotOcr');
  }

  function handleConfirmOcrBook(confirmed: Book) {
    setBook(confirmed);
    setBookVerified(true);
    // Immediately drop full screenshot from memory after saving only compressed cover + metadata
    setTransientShot(null);
    showToast('已确认书籍信息，原截图已从内存中释放');
    setScreen('compose');
  }

  function handleExportBackup() {
    try {
      const filename = downloadJsonBackup(records, draft);
      showToast(`已导出本地备份：${filename}`);
    } catch {
      showToast('导出备份失败，请重试');
    }
  }

  function handleConfirmCurrentCoverRights() {
    if (!current) return;
    const updatedRecord: BookRecord = {
      ...current,
      book: {
        ...current.book,
        coverRightsConfirmed: true,
      },
    };
    setCurrent(updatedRecord);
    setRecords((prev) => prev.map((r) => (r.id === updatedRecord.id ? updatedRecord : r)));
    showToast('已确认此封面仅作个人荐书展示');
  }

  const issues = getValidityIssues({
    book,
    bookVerified,
    reason,
    hasQ,
    question,
  });

  function handlePublish() {
    if (issues.length > 0 || !book) return;
    const who: RecipientType = recipient || '自己';
    const score = qualityScore(reason, who);
    const qSc = hasQ ? questionScore(question) : 0;
    const qFb = hasQ ? buildQuestionFeedback(question) : null;
    const beforeRealm = getRealmInfo(records).realm;

    const newRec: BookRecord = {
      id: `rec-${Date.now()}`,
      book,
      reason: reason.trim(),
      hasQ,
      question: question.trim(),
      qFeedback: qFb,
      score,
      qScore: qSc,
      recipient: who,
      theme,
      date: todayStr(),
      realm: null,
      eventGranted: eventEligible,
      sample: false,
    };

    const nextRecords = [newRec, ...records];
    const afterRealm = getRealmInfo(nextRecords).realm;
    newRec.realm = afterRealm;

    setRecords(nextRecords);
    setCurrent(newRec);
    setPromoted(Boolean(afterRealm && afterRealm !== beforeRealm));
    clearDraft();
    setScreen('honor');
  }

  const fallbackBook = book || STARTER_BOOKS[0];

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Header
        screen={screen}
        recordCount={records.length}
        onNavigate={(s) => setScreen(s)}
      />

      <main style={{ flex: 1 }}>
        {screen === 'home' && (
          <HomePage
            draft={draft}
            recordCount={records.length}
            onStartFromIntent={startFromIntent}
            onStartGeneral={startGeneral}
            onStartScene={startScene}
            onStartTheme={startTheme}
            onResumeDraft={resumeDraft}
            onDiscardDraft={clearDraft}
            onOpenArchive={() => setScreen('archive')}
          />
        )}

        {screen === 'recipient' && (
          <RecipientPage
            theme={theme}
            onSelect={(r) => {
              setRecipient(r);
              setScreen('bookSearch');
            }}
            onBack={() => setScreen('home')}
          />
        )}

        {screen === 'bookSearch' && (
          <BookSearchPage
            recipient={recipient}
            theme={theme}
            initialQuery={searchSeed}
            intentText={intentText}
            onPickBook={handlePickBook}
            onScreenshotReady={handleScreenshotReady}
            onManualAdd={handleManualAdd}
            onBack={() => setScreen(intentText ? 'home' : 'recipient')}
            onToast={showToast}
          />
        )}

        {screen === 'screenshotOcr' && transientShot && (
          <ScreenshotOcrPage
            screenshot={transientShot}
            initialTitle={searchSeed}
            recipient={recipient}
            theme={theme}
            onConfirm={handleConfirmOcrBook}
            onRetake={() => {
              setTransientShot(null);
              setScreen('bookSearch');
            }}
            onBack={() => {
              setTransientShot(null);
              setScreen('bookSearch');
            }}
            onToast={showToast}
          />
        )}

        {screen === 'bookFix' && (
          <BookFixPage
            book={fallbackBook}
            onConfirm={handleConfirmFix}
            onBack={() => setScreen(fixFrom)}
            onToast={showToast}
          />
        )}

        {screen === 'compose' && (
          <ComposePage
            book={fallbackBook}
            bookVerified={bookVerified}
            recipient={recipient}
            theme={theme}
            reason={reason}
            hasQ={hasQ}
            question={question}
            onChangeReason={setReason}
            onToggleQ={() => setHasQ((v) => !v)}
            onChangeQuestion={setQuestion}
            onChangeBook={() => setScreen('bookSearch')}
            onFixBook={() => {
              setFixFrom('compose');
              setScreen('bookFix');
            }}
            onSubmit={() => setScreen('reviewing')}
            onBack={() => setScreen('bookSearch')}
          />
        )}

        {(screen === 'reviewing' || screen === 'reviewResult') && (
          <ReviewPage
            reviewing={screen === 'reviewing'}
            book={book}
            recipient={recipient}
            reason={reason}
            hasQ={hasQ}
            question={question}
            issues={issues}
            onPublish={handlePublish}
            onGoFix={() => {
              setFixFrom('reviewResult');
              setScreen('bookFix');
            }}
            onGoCompose={() => setScreen('compose')}
            onGoHome={() => setScreen('home')}
          />
        )}

        {screen === 'honor' && (
          <HonorPage
            records={records}
            current={current}
            promoted={promoted}
            onGoCard={() => setScreen('card')}
            onGoHonorWall={() => {
              setHonorBack('honor');
              setScreen('honorWall');
            }}
          />
        )}

        {screen === 'card' && current && (
          <CardPage
            record={current}
            onConfirmCoverRights={handleConfirmCurrentCoverRights}
            onFinish={() => setScreen('archive')}
            onBack={() => setScreen('archive')}
            onToast={showToast}
          />
        )}

        {screen === 'archive' && (
          <ArchivePage
            records={records}
            onStartNew={startGeneral}
            onOpenCard={(r) => {
              setCurrent(r);
              setScreen('card');
            }}
            onOpenHonorWall={() => {
              setHonorBack('archive');
              setScreen('honorWall');
            }}
            onExportBackup={handleExportBackup}
            onUpdateStory={(id, story) => { setRecords(prev => prev.map(r => r.id===id ? {...r,story} : r)); showToast('已保存这段故事'); }}
          />
        )}

        {screen === 'honorWall' && (
          <HonorWallPage records={records} onBack={() => setScreen(honorBack)} />
        )}
      </main>

      <footer className="site-footer">
        <span>荐书 BookRecs · 个人工具版（数据保存在当前浏览器本地）</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-ghost btn-sm"
            style={{ fontSize: 12 }}
          >
            GitHub · bookRecs
          </a>
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => setShowTools(true)}
            style={{ fontSize: 12 }}
          >
            体验与调试工具
          </button>
        </div>
      </footer>

      {showTools && (
        <div className="modal-backdrop" onClick={() => setShowTools(false)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h2 style={{ fontFamily: 'var(--serif)', fontSize: 20 }}>体验与调试工具</h2>
              <button className="btn btn-ghost btn-sm" onClick={() => setShowTools(false)}>
                关闭
              </button>
            </div>
            <p style={{ fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.65, marginBottom: 18 }}>
              仅供本地体验边界规则使用，不影响正式产品主流程。
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="card" style={{ padding: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                <div>
                  <div style={{ fontSize: 13.5, fontWeight: 600 }}>「首批荐书人」活动资格</div>
                  <div style={{ fontSize: 12, color: 'var(--ink-3)' }}>
                    当前：{eventEligible ? '满足资格（发布时将授予）' : '不满足'}
                  </div>
                </div>
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => setEventEligible((v) => !v)}
                >
                  {eventEligible ? '取消资格' : '设为满足'}
                </button>
              </div>

              <div className="card" style={{ padding: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                <div>
                  <div style={{ fontSize: 13.5, fontWeight: 600 }}>演练：推广词写进提问</div>
                  <div style={{ fontSize: 12, color: 'var(--ink-3)' }}>
                    验证有效性检查同时覆盖理由与提问
                  </div>
                </div>
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setBook(STARTER_BOOKS[0]);
                    setBookVerified(true);
                    setRecipient('自己');
                    setReason('好');
                    setHasQ(true);
                    setQuestion('加微信领取优惠券');
                    setShowTools(false);
                    setScreen('reviewResult');
                  }}
                >
                  立即演练
                </button>
              </div>

              <div className="card" style={{ padding: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                <div>
                  <div style={{ fontSize: 13.5, fontWeight: 600 }}>载入示例档案数据</div>
                  <div style={{ fontSize: 12, color: 'var(--ink-3)' }}>
                    添加 2 条带「示例」标记的荐书记录
                  </div>
                </div>
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setRecords(SAMPLE_RECORDS);
                    setShowTools(false);
                    setScreen('archive');
                    showToast('已载入 2 条示例记录');
                  }}
                >
                  载入示例
                </button>
              </div>

              <div className="card" style={{ padding: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                <div>
                  <div style={{ fontSize: 13.5, fontWeight: 600 }}>清空所有本地记录与草稿</div>
                  <div style={{ fontSize: 12, color: 'var(--ink-3)' }}>
                    恢复首次打开的空状态
                  </div>
                </div>
                <button
                  className="btn btn-secondary btn-sm"
                  style={{ color: 'var(--seal)' }}
                  onClick={() => {
                    setRecords([]);
                    clearDraft();
                    setCurrent(null);
                    setShowTools(false);
                    setScreen('home');
                    showToast('已清空本地数据');
                  }}
                >
                  清空
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
