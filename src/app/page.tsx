"use client";

import { useState, useEffect, useRef, useCallback } from "react";

// --- 型定義 ---
type Priority = "high" | "medium" | "low";
type Category = "work" | "personal" | "other";

type Todo = {
  id: string;
  text: string;
  done: boolean;
  priority: Priority;
  category: Category;
  dueDate: string; // YYYY-MM-DD or ""
  createdAt: number;
};

const PRIORITY_CONFIG: Record<Priority, { label: string; color: string; badge: string; dot: string }> = {
  high:   { label: "高", color: "text-red-600",    badge: "bg-red-100 text-red-700 ring-red-200",       dot: "bg-red-500" },
  medium: { label: "中", color: "text-amber-600",  badge: "bg-amber-100 text-amber-700 ring-amber-200", dot: "bg-amber-500" },
  low:    { label: "低", color: "text-blue-600",   badge: "bg-blue-100 text-blue-700 ring-blue-200",    dot: "bg-blue-500" },
};

const CATEGORY_CONFIG: Record<Category, { label: string; emoji: string; badge: string }> = {
  work:     { label: "仕事",         emoji: "💼", badge: "bg-emerald-100 text-emerald-700 ring-emerald-200" },
  personal: { label: "プライベート", emoji: "🏠", badge: "bg-purple-100 text-purple-700 ring-purple-200" },
  other:    { label: "その他",       emoji: "📌", badge: "bg-gray-100 text-gray-600 ring-gray-200" },
};

// --- プログレスリング ---
function ProgressRing({ percent }: { percent: number }) {
  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (percent / 100) * circumference;

  return (
    <div className="relative w-28 h-28 flex items-center justify-center">
      <svg className="w-28 h-28 -rotate-90" viewBox="0 0 96 96">
        <circle cx="48" cy="48" r={radius} fill="none" stroke="#d1fae5" strokeWidth="8" />
        <circle
          cx="48" cy="48" r={radius} fill="none"
          stroke="#059669" strokeWidth="8" strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="progress-ring-circle"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-bold text-emerald-700">{Math.round(percent)}%</span>
        <span className="text-[10px] text-emerald-600 font-medium">完了</span>
      </div>
    </div>
  );
}

// --- フィルターボタン ---
function FilterButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all
        ${active
          ? "bg-emerald-600 text-white shadow-sm"
          : "bg-white text-gray-600 hover:bg-emerald-50 hover:text-emerald-700 ring-1 ring-gray-200"
        }`}
    >
      {children}
    </button>
  );
}

// --- 日付ヘルパー ---
function formatDate(dateStr: string): string {
  if (!dateStr) return "";
  const d = new Date(dateStr + "T00:00:00");
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

function isOverdue(dateStr: string): boolean {
  if (!dateStr) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return new Date(dateStr + "T00:00:00") < today;
}

// --- メインコンポーネント ---
export default function Home() {
  const [todos, setTodos] = useState<Todo[]>([]);
  const [input, setInput] = useState("");
  const [priority, setPriority] = useState<Priority>("medium");
  const [category, setCategory] = useState<Category>("work");
  const [dueDate, setDueDate] = useState("");
  const [mounted, setMounted] = useState(false);

  // フィルター
  const [filterCategory, setFilterCategory] = useState<Category | "all">("all");
  const [filterPriority, setFilterPriority] = useState<Priority | "all">("all");

  // アニメーション管理
  const [animatingIds, setAnimatingIds] = useState<Set<string>>(new Set());
  const [removingIds, setRemovingIds] = useState<Set<string>>(new Set());
  const [checkPopId, setCheckPopId] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);

  // LocalStorageから復元
  useEffect(() => {
    const saved = localStorage.getItem("todos-v2");
    if (saved) {
      try { setTodos(JSON.parse(saved)); } catch { /* ignore */ }
    }
    setMounted(true);
  }, []);

  // LocalStorageに保存
  useEffect(() => {
    if (mounted) {
      localStorage.setItem("todos-v2", JSON.stringify(todos));
    }
  }, [todos, mounted]);

  const addTodo = useCallback(() => {
    const trimmed = input.trim();
    if (!trimmed) return;
    const newId = crypto.randomUUID();
    setTodos((prev) => [
      {
        id: newId,
        text: trimmed,
        done: false,
        priority,
        category,
        dueDate,
        createdAt: Date.now(),
      },
      ...prev,
    ]);
    setAnimatingIds((prev) => new Set(prev).add(newId));
    setTimeout(() => {
      setAnimatingIds((prev) => {
        const next = new Set(prev);
        next.delete(newId);
        return next;
      });
    }, 400);
    setInput("");
    setDueDate("");
    inputRef.current?.focus();
  }, [input, priority, category, dueDate]);

  const toggleTodo = useCallback((id: string) => {
    setCheckPopId(id);
    setTimeout(() => setCheckPopId(null), 350);
    setTodos((prev) =>
      prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t))
    );
  }, []);

  const deleteTodo = useCallback((id: string) => {
    setRemovingIds((prev) => new Set(prev).add(id));
    setTimeout(() => {
      setTodos((prev) => prev.filter((t) => t.id !== id));
      setRemovingIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }, 250);
  }, []);

  // フィルタ済みリスト
  const filtered = todos.filter((t) => {
    if (filterCategory !== "all" && t.category !== filterCategory) return false;
    if (filterPriority !== "all" && t.priority !== filterPriority) return false;
    return true;
  });

  // 統計
  const total = todos.length;
  const doneCount = todos.filter((t) => t.done).length;
  const percent = total === 0 ? 0 : (doneCount / total) * 100;

  return (
    <main className="flex-1 flex items-start justify-center px-4 py-8 sm:py-12">
      <div className="w-full max-w-2xl">
        {/* ヘッダー + プログレス */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-emerald-900 mb-1">
              ToDo管理
            </h1>
            <p className="text-sm text-emerald-600">
              {mounted
                ? total === 0
                  ? "タスクを追加してください"
                  : `${total}件中 ${doneCount}件完了`
                : "\u00A0"}
            </p>
          </div>
          {mounted && total > 0 && <ProgressRing percent={percent} />}
        </div>

        {/* 入力フォーム */}
        <div className="bg-white rounded-2xl shadow-sm ring-1 ring-emerald-100 p-5 mb-6">
          <form
            onSubmit={(e) => { e.preventDefault(); addTodo(); }}
            className="space-y-3"
          >
            {/* テキスト入力 + 追加ボタン */}
            <div className="flex gap-2">
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="新しいタスクを入力…"
                className="flex-1 rounded-xl border border-emerald-200 px-4 py-2.5 text-sm
                           focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent
                           placeholder:text-gray-400 bg-emerald-50/50"
              />
              <button
                type="submit"
                disabled={!input.trim()}
                className="rounded-xl bg-emerald-600 text-white px-5 py-2.5 text-sm font-medium
                           hover:bg-emerald-700 active:bg-emerald-800
                           disabled:opacity-30 disabled:cursor-not-allowed
                           transition-all shadow-sm hover:shadow-md"
              >
                追加
              </button>
            </div>

            {/* オプション行 */}
            <div className="flex flex-wrap items-center gap-3 text-xs">
              {/* 優先度 */}
              <div className="flex items-center gap-1.5">
                <span className="text-gray-500 font-medium">優先度</span>
                {(["high", "medium", "low"] as Priority[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPriority(p)}
                    className={`px-2.5 py-1 rounded-lg transition-all font-medium
                      ${priority === p
                        ? `${PRIORITY_CONFIG[p].badge} ring-1`
                        : "text-gray-400 hover:text-gray-600"
                      }`}
                  >
                    {PRIORITY_CONFIG[p].label}
                  </button>
                ))}
              </div>

              <div className="w-px h-4 bg-gray-200" />

              {/* カテゴリ */}
              <div className="flex items-center gap-1.5">
                <span className="text-gray-500 font-medium">カテゴリ</span>
                {(["work", "personal", "other"] as Category[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCategory(c)}
                    className={`px-2.5 py-1 rounded-lg transition-all font-medium
                      ${category === c
                        ? `${CATEGORY_CONFIG[c].badge} ring-1`
                        : "text-gray-400 hover:text-gray-600"
                      }`}
                  >
                    {CATEGORY_CONFIG[c].emoji} {CATEGORY_CONFIG[c].label}
                  </button>
                ))}
              </div>

              <div className="w-px h-4 bg-gray-200" />

              {/* 締め切り */}
              <div className="flex items-center gap-1.5">
                <span className="text-gray-500 font-medium">締切</span>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="rounded-lg border border-gray-200 px-2 py-1 text-xs
                             focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
                />
              </div>
            </div>
          </form>
        </div>

        {/* フィルター */}
        {mounted && total > 0 && (
          <div className="flex flex-wrap items-center gap-2 mb-4">
            <span className="text-xs text-gray-400 font-medium mr-1">フィルター</span>
            {/* カテゴリフィルター */}
            <FilterButton active={filterCategory === "all"} onClick={() => setFilterCategory("all")}>
              すべて
            </FilterButton>
            {(["work", "personal", "other"] as Category[]).map((c) => (
              <FilterButton
                key={c}
                active={filterCategory === c}
                onClick={() => setFilterCategory(filterCategory === c ? "all" : c)}
              >
                {CATEGORY_CONFIG[c].emoji} {CATEGORY_CONFIG[c].label}
              </FilterButton>
            ))}

            <div className="w-px h-4 bg-gray-200 mx-1" />

            {/* 優先度フィルター */}
            <FilterButton active={filterPriority === "all"} onClick={() => setFilterPriority("all")}>
              全優先度
            </FilterButton>
            {(["high", "medium", "low"] as Priority[]).map((p) => (
              <FilterButton
                key={p}
                active={filterPriority === p}
                onClick={() => setFilterPriority(filterPriority === p ? "all" : p)}
              >
                {PRIORITY_CONFIG[p].label}
              </FilterButton>
            ))}
          </div>
        )}

        {/* タスク一覧 */}
        {mounted && (
          <ul className="space-y-2">
            {filtered.map((todo) => {
              const overdue = !todo.done && isOverdue(todo.dueDate);
              return (
                <li
                  key={todo.id}
                  className={`group flex items-center gap-3 rounded-xl border bg-white px-4 py-3 transition-all
                    ${animatingIds.has(todo.id) ? "animate-slide-in" : ""}
                    ${removingIds.has(todo.id) ? "animate-fade-out" : ""}
                    ${todo.done
                      ? "border-gray-100 bg-gray-50/50"
                      : overdue
                        ? "border-red-200 bg-red-50/30"
                        : "border-emerald-100 hover:border-emerald-300 hover:shadow-sm"
                    }`}
                >
                  {/* 優先度ドット */}
                  <div className={`w-2 h-2 rounded-full flex-shrink-0 ${
                    todo.done ? "bg-gray-300" : PRIORITY_CONFIG[todo.priority].dot
                  }`} />

                  {/* チェックボタン */}
                  <button
                    onClick={() => toggleTodo(todo.id)}
                    className={`flex-shrink-0 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all
                      ${checkPopId === todo.id ? "animate-check-pop" : ""}
                      ${todo.done
                        ? "bg-emerald-600 border-emerald-600"
                        : "border-emerald-300 hover:border-emerald-500"
                      }`}
                    aria-label={todo.done ? "未完了に戻す" : "完了にする"}
                  >
                    {todo.done && (
                      <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    )}
                  </button>

                  {/* テキスト + メタ */}
                  <div className="flex-1 min-w-0">
                    <span className={`text-sm transition-all block truncate ${
                      todo.done ? "line-through text-gray-400" : "text-gray-800"
                    }`}>
                      {todo.text}
                    </span>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                        todo.done ? "bg-gray-100 text-gray-400" : CATEGORY_CONFIG[todo.category].badge
                      }`}>
                        {CATEGORY_CONFIG[todo.category].emoji} {CATEGORY_CONFIG[todo.category].label}
                      </span>
                      {todo.dueDate && (
                        <span className={`text-[10px] font-medium ${
                          todo.done ? "text-gray-400" : overdue ? "text-red-500" : "text-gray-500"
                        }`}>
                          {overdue && !todo.done ? "⚠ " : "📅 "}
                          {formatDate(todo.dueDate)}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* 優先度バッジ */}
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium flex-shrink-0 ${
                    todo.done ? "bg-gray-100 text-gray-400" : PRIORITY_CONFIG[todo.priority].badge
                  }`}>
                    {PRIORITY_CONFIG[todo.priority].label}
                  </span>

                  {/* 削除ボタン */}
                  <button
                    onClick={() => deleteTodo(todo.id)}
                    className="opacity-0 group-hover:opacity-100 text-gray-400 hover:text-red-500
                               transition-all p-1 -mr-1 flex-shrink-0"
                    aria-label="削除"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </li>
              );
            })}

            {/* フィルターで結果0件 */}
            {filtered.length === 0 && total > 0 && (
              <li className="text-center text-sm text-gray-400 py-8">
                該当するタスクがありません
              </li>
            )}
          </ul>
        )}
      </div>
    </main>
  );
}
