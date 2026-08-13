"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { RequireAuth } from "@/components/RequireAuth";
import { useAuth } from "@/lib/firebase/AuthProvider";
import {
  DEFAULT_SETTINGS,
  createSaveSlot,
  deleteSaveSlot,
  listSaveSlots,
  loadSettings,
  writeSettings,
  type GameSettings,
  type SaveSlot,
} from "@/lib/game/save";

function formatDate(timestamp: SaveSlot["updatedAt"]) {
  if (!timestamp) return "";
  return timestamp.toDate().toLocaleString();
}

function TitleScreen() {
  const { user, signOut } = useAuth();
  const router = useRouter();

  const [loadingData, setLoadingData] = useState(true);
  const [slots, setSlots] = useState<SaveSlot[]>([]);
  const [settings, setSettings] = useState<GameSettings>(DEFAULT_SETTINGS);
  const [showSettings, setShowSettings] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [creating, setCreating] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const refreshSlots = useCallback(async () => {
    if (!user) return;
    setSlots(await listSaveSlots(user.uid));
  }, [user]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const [slotData, settingsData] = await Promise.all([
        listSaveSlots(user.uid),
        loadSettings(user.uid),
      ]);
      setSlots(slotData);
      setSettings(settingsData);
      setLoadingData(false);
    })();
  }, [user]);

  const handleSettingsChange = async (next: GameSettings) => {
    setSettings(next);
    if (!user) return;
    setSavingSettings(true);
    try {
      await writeSettings(user.uid, next);
    } finally {
      setSavingSettings(false);
    }
  };

  const handleNewGame = async () => {
    if (!user) return;
    setCreating(true);
    try {
      const saveId = await createSaveSlot(user.uid, {
        name: `저장 ${slots.length + 1}`,
        scene: "MainScene",
        progress: {},
      });
      router.push(`/game?save=${saveId}&intro=1`);
    } finally {
      setCreating(false);
    }
  };

  const handleContinue = (saveId: string) => {
    router.push(`/game?save=${saveId}`);
  };

  const handleDelete = async (saveId: string) => {
    if (!user) return;
    if (!window.confirm("이 세이브를 삭제할까요?")) return;
    setDeletingId(saveId);
    try {
      await deleteSaveSlot(user.uid, saveId);
      await refreshSlots();
    } finally {
      setDeletingId(null);
    }
  };

  if (loadingData) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-sm text-gray-400">불러오는 중...</p>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-8 px-4 py-12">
      <div className="text-center">
        <h1 className="text-3xl font-semibold">Project LG</h1>
        <p className="mt-2 text-sm text-gray-400">{user?.displayName ?? user?.email}</p>
      </div>

      <div className="w-full max-w-sm">
        <h2 className="mb-3 text-sm font-medium text-gray-400">세이브 슬롯</h2>
        {slots.length === 0 ? (
          <p className="rounded-md border border-white/10 p-4 text-center text-xs text-gray-500">
            저장된 게임이 없습니다.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {slots.map((slot) => (
              <li
                key={slot.id}
                className="flex items-center justify-between rounded-md border border-white/20 p-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{slot.name}</p>
                  <p className="text-xs text-gray-500">{formatDate(slot.updatedAt)}</p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <button
                    onClick={() => handleContinue(slot.id)}
                    className="rounded-md bg-white px-3 py-1.5 text-xs font-medium text-black transition hover:bg-gray-200"
                  >
                    이어하기
                  </button>
                  <button
                    onClick={() => handleDelete(slot.id)}
                    disabled={deletingId === slot.id}
                    className="rounded-md border border-red-400/50 px-3 py-1.5 text-xs font-medium text-red-400 transition hover:bg-red-400/10 disabled:opacity-40"
                  >
                    삭제
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex w-full max-w-sm flex-col gap-3">
        <button
          onClick={handleNewGame}
          disabled={creating}
          className="rounded-md border border-white/30 px-5 py-2.5 text-sm font-medium transition hover:bg-white/10 disabled:opacity-40"
        >
          {creating ? "생성 중..." : "새 게임"}
        </button>
        <button
          onClick={() => setShowSettings((v) => !v)}
          className="rounded-md border border-white/30 px-5 py-2.5 text-sm font-medium transition hover:bg-white/10"
        >
          설정
        </button>
        <button
          onClick={signOut}
          className="text-xs text-gray-500 hover:text-gray-300"
        >
          로그아웃
        </button>
      </div>

      {showSettings && (
        <div className="w-full max-w-sm rounded-md border border-white/20 p-4">
          <div className="flex items-center justify-between text-sm">
            <label htmlFor="bgm">BGM 볼륨</label>
            <span>{Math.round(settings.bgmVolume * 100)}%</span>
          </div>
          <input
            id="bgm"
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.bgmVolume}
            onChange={(e) =>
              handleSettingsChange({
                ...settings,
                bgmVolume: Number(e.target.value),
              })
            }
            className="w-full"
          />

          <div className="mt-3 flex items-center justify-between text-sm">
            <label htmlFor="sfx">효과음 볼륨</label>
            <span>{Math.round(settings.sfxVolume * 100)}%</span>
          </div>
          <input
            id="sfx"
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.sfxVolume}
            onChange={(e) =>
              handleSettingsChange({
                ...settings,
                sfxVolume: Number(e.target.value),
              })
            }
            className="w-full"
          />

          {savingSettings && (
            <p className="mt-2 text-xs text-gray-500">저장 중...</p>
          )}
        </div>
      )}
    </div>
  );
}

export default function TitlePage() {
  return (
    <RequireAuth>
      <TitleScreen />
    </RequireAuth>
  );
}
