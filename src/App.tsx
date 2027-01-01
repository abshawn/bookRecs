import { activitySnapshot, canJoinCurrentActivity, getCurrentActivity, type RecommendationActivity } from './config/activities';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { AnnualTheme, Book, BookRecord, BackupMergePreview, Draft, RecipientType, Screen } from './types';
import {
  buildQuestionFeedback,
  getRealmInfo,
  getValidityIssues,
  qualityScore,
  questionScore,
} from './rules/evaluation';
import { pickCoverColor, STARTER_BOOKS } from './services/bookSearch';
import type { CapturedScreenshot } from './services/screenCapture';
import type { ParsedIntent } from './utils/intentParser';
import { clearSearchResume, loadSearchResume, saveSearchResume } from './utils/searchResume';
import { downloadJsonBackup, mergeBackupRecords, persistMergedBackup } from './utils/backup';
import { persistBookMetadataEdit, type BookMetadataEdit } from './utils/editBook';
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
  const [restoredSearch] = useState(() => {
    try { return loadSearchResume(localStorage); } catch { return null; }
  });
  const [screen, setActiveScreen] = useState<Screen>(restoredSearch ? 'bookSearch' : 'home');
  const [lookupActive, setLookupActive] = useState(Boolean(restoredSearch));
  const [theme, setTheme] = useState<AnnualTheme>(restoredSearch?.theme ?? null);
  const [recipient, setRecipient] = useState<RecipientType | null>(restoredSearch?.recipient ?? null);
  const [book, setBook] = useState<Book | null>(null);
  const [bookVerified, setBookVerified] = useState(true);
  const [fixFrom, setFixFrom] = useState<Screen>('bookSearch');
  const [reason, setReason] = useState(restoredSearch?.reason ?? '');
  const [hasQ, setHasQ] = useState(restoredSearch?.hasQ ?? false);
  const [question, setQuestion] = useState(restoredSearch?.question ?? '');
  const [intentText, setIntentText] = useState(restoredSearch?.intentText ?? '');
  const [searchSeed, setSearchSeed] = useState(restoredSearch?.query ?? '');
  // Transient screenshot kept strictly in React memory — NEVER written to localStorage
  const [transientShot, setTransientShot] = useState<CapturedScreenshot | null>(null);

  const [records, setRecords] = useState<BookRecord[]>(loadRecords);
  const [draft, setDraft] = useState<Draft | null>(loadDraft);
  const [current, setCurrent] = useState<BookRecord | null>(null);
  const [promoted, setPromoted] = useState(false);
  const eventEligible = false;
  const [honorBack, setHonorBack] = useState<Screen>('honor');

  const [toast, setToast] = useState('');
  const toastTimer = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 2400);
  }, []);

  // Clear only the separate lookup checkpoint on explicit navigation away.
  function setScreen(next: Screen) {
    if (next !== 'bookSearch' && next !== 'screenshotOcr') {
      try { clearSearchResume(localStorage); } catch { /* Storage may be unavailable. */ }
      setLookupActive(false);
    }
    setActiveScreen(next);
  }

  function persistLookup(query: string): boolean {
    try {
      return saveSearchResume(localStorage, { query, recipient, theme, intentText, reason, hasQ, question });
    } catch {
      return false;
    }
  }

  function handleSearchQueryChange(query: string) {
    setSearchSeed(query);
    if (lookupActive) persistLookup(query);
  }

  function handleExternalSearch(query: string): boolean {
    setSearchSeed(query);
    const saved = persistLookup(query);
    if (saved) setLookupActive(true);
    return saved;
  }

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

  function startTheme(activity: RecommendationActivity) {
    if (getCurrentActivity()?.id !== activity.id) { showToast('活动已切换，请重新选择'); return; }
    setTheme(activitySnapshot(activity));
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
    setSearchSeed(draft.book?.title || '');
    setTransientShot(null);
    setScreen(draft.book ? 'compose' : 'bookSearch');
  }

  function handleManualAdd(initialTitle: string) {
    setSearchSeed(initialTitle);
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
      showToast(`已发起备份下载：${filename}`);
    } catch {
      showToast('导出备份失败，请重试');
    }
  }

  function handleEditBook(id: string, edits: BookMetadataEdit): string | null {
    try {
      const result = persistBookMetadataEdit(localStorage, STORAGE_RECORDS_KEY, records, id, edits);
      if (!result.ok) return result.error;
      setRecords(result.records);
      setCurrent(previous => previous?.id === id ? result.record : previous);
      showToast('书籍信息已更新，可以重新保存荐书卡');
      return null;
    } catch {
      return '未能保存修改，原记录未变；请检查本地存储后重试。';
    }
  }

  function handleChangeCurrentRecipient(who: RecipientType) {
    if (!current || current.sample || current.recipient === who) return;
    const updatedRecord = { ...current, recipient: who, score: qualityScore(current.reason, who) };
    const nextRecords = records.map(r => r.id === updatedRecord.id ? updatedRecord : r);
    // The edited card's displayed realm and quality should reflect its corrected recipient.
    updatedRecord.realm = getRealmInfo(nextRecords).realm;
    try {
      localStorage.setItem(STORAGE_RECORDS_KEY, JSON.stringify(nextRecords));
    } catch {
      showToast('未能保存修改，请检查本地存储后重试');
      return;
    }
    setCurrent(updatedRecord);
    setRecords(nextRecords);
    showToast('推荐对象已更新，可以重新保存图片');
  }

  function handleJoinCurrentActivity() {
    if (!current) return;
    const activity = getCurrentActivity();
    if (!activity || !canJoinCurrentActivity(current, activity)) return;
    const updatedRecord = {...current, theme:activitySnapshot(activity)};
    const nextRecords=records.map(r=>r.id===current.id?updatedRecord:r);
    try { localStorage.setItem(STORAGE_RECORDS_KEY, JSON.stringify(nextRecords)); }
    catch { showToast('未能保存活动标记，请检查本地存储后重试'); return; }
    setRecords(nextRecords);
    setCurrent(updatedRecord);
    showToast('已参加活动，原荐书记录不变，可重新保存图片');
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
            query={searchSeed}
            onQueryChange={handleSearchQueryChange}
            onBeforeExternalSearch={handleExternalSearch}
            resumeLookup={lookupActive}
            intentText={intentText}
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
            onChangeRecipient={handleChangeCurrentRecipient}
            onEditBook={edits => handleEditBook(current.id, edits)}
            onJoinActivity={handleJoinCurrentActivity}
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
            draft={draft}
            onExportBackup={handleExportBackup}
            onImportBackup={preview => {
              const merged = mergeBackupRecords(records, draft, preview);
              const result = persistMergedBackup(localStorage, STORAGE_RECORDS_KEY, STORAGE_DRAFT_KEY, merged);
              if (!result.ok) return result.error;
              setRecords(merged.records);
              if (merged.draftRestored) setDraft(merged.draft);
              showToast(`导入完成：新增 ${merged.addedCount} 条档案，跳过 ${merged.skippedDuplicateCount} 条重复${merged.draftRestored ? '，已恢复草稿' : ''}。`);
              return null;
            }}
            onEditBook={handleEditBook}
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
        </div>
      </footer>

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
