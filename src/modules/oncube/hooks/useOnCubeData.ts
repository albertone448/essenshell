import { useCallback, useEffect, useState } from 'react';

import { useAuth } from '@/core/auth';
import {
  createSolve,
  deleteSolve,
  fetchManageablePuzzles,
  fetchOnCubePuzzleOverview,
  fetchPuzzleSolves,
  fetchPuzzleStats,
  setUserPuzzleEnabled,
} from '@/modules/oncube/services/oncubeRepository';
import {
  type OnCubeManageablePuzzle,
  type OnCubePuzzleOverview,
  type OnCubePuzzleStats,
  type OnCubeSolve,
} from '@/modules/oncube/types';

const HISTORY_PAGE_SIZE = 50;

export function useOnCubeData() {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const [overview, setOverview] = useState<OnCubePuzzleOverview[]>([]);
  const [manageablePuzzles, setManageablePuzzles] = useState<OnCubeManageablePuzzle[]>([]);
  const [loadingOverview, setLoadingOverview] = useState(true);
  const [errorOverview, setErrorOverview] = useState<string | null>(null);

  const [selectedPuzzleId, setSelectedPuzzleId] = useState<string | null>(null);
  const [puzzleStats, setPuzzleStats] = useState<OnCubePuzzleStats>({
    solve_count: 0,
    pb_ms: null,
  });
  const [solves, setSolves] = useState<OnCubeSolve[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorDetail, setErrorDetail] = useState<string | null>(null);

  const reloadOverview = useCallback(async () => {
    if (!userId) {
      setOverview([]);
      setManageablePuzzles([]);
      setLoadingOverview(false);
      return;
    }

    setLoadingOverview(true);
    setErrorOverview(null);
    try {
      const [overviewRows, manageableRows] = await Promise.all([
        fetchOnCubePuzzleOverview(),
        fetchManageablePuzzles(userId),
      ]);
      setOverview(overviewRows);
      setManageablePuzzles(manageableRows);
    } catch (err) {
      setErrorOverview(
        err instanceof Error ? err.message : 'No pudimos cargar tus cubos. Intenta de nuevo.',
      );
    } finally {
      setLoadingOverview(false);
    }
  }, [userId]);

  const reloadDetail = useCallback(async () => {
    if (!userId || !selectedPuzzleId) {
      return;
    }

    setLoadingDetail(true);
    setErrorDetail(null);
    try {
      const [stats, initialSolves] = await Promise.all([
        fetchPuzzleStats(selectedPuzzleId),
        fetchPuzzleSolves({
          userId,
          puzzleId: selectedPuzzleId,
          limit: HISTORY_PAGE_SIZE,
          offset: 0,
        }),
      ]);
      setPuzzleStats(stats);
      setSolves(initialSolves);
    } catch (err) {
      setErrorDetail(
        err instanceof Error
          ? err.message
          : 'No pudimos cargar los tiempos de este cubo. Intenta de nuevo.',
      );
    } finally {
      setLoadingDetail(false);
    }
  }, [userId, selectedPuzzleId]);

  useEffect(() => {
    let active = true;

    async function run() {
      if (!userId) {
        if (active) {
          setOverview([]);
          setManageablePuzzles([]);
          setLoadingOverview(false);
        }
        return;
      }

      try {
        const [overviewRows, manageableRows] = await Promise.all([
          fetchOnCubePuzzleOverview(),
          fetchManageablePuzzles(userId),
        ]);
        if (!active) {
          return;
        }
        setOverview(overviewRows);
        setManageablePuzzles(manageableRows);
        setErrorOverview(null);
      } catch (err) {
        if (!active) {
          return;
        }
        setErrorOverview(
          err instanceof Error ? err.message : 'No pudimos cargar tus cubos. Intenta de nuevo.',
        );
      } finally {
        if (active) {
          setLoadingOverview(false);
        }
      }
    }

    void run();

    return () => {
      active = false;
    };
  }, [userId]);

  useEffect(() => {
    if (!userId || !selectedPuzzleId) {
      return;
    }

    let active = true;

    async function run() {
      try {
        const [stats, initialSolves] = await Promise.all([
          fetchPuzzleStats(selectedPuzzleId as string),
          fetchPuzzleSolves({
            userId: userId as string,
            puzzleId: selectedPuzzleId as string,
            limit: HISTORY_PAGE_SIZE,
            offset: 0,
          }),
        ]);
        if (!active) {
          return;
        }
        setPuzzleStats(stats);
        setSolves(initialSolves);
        setErrorDetail(null);
      } catch (err) {
        if (!active) {
          return;
        }
        setErrorDetail(
          err instanceof Error
            ? err.message
            : 'No pudimos cargar los tiempos de este cubo. Intenta de nuevo.',
        );
      } finally {
        if (active) {
          setLoadingDetail(false);
        }
      }
    }

    void run();

    return () => {
      active = false;
    };
  }, [userId, selectedPuzzleId]);

  const selectPuzzle = useCallback((puzzleId: string | null) => {
    setSelectedPuzzleId(puzzleId);
    setErrorDetail(null);
    if (puzzleId) {
      setLoadingDetail(true);
      setSolves([]);
      setPuzzleStats({ solve_count: 0, pb_ms: null });
    } else {
      setLoadingDetail(false);
      setSolves([]);
      setPuzzleStats({ solve_count: 0, pb_ms: null });
    }
  }, []);

  const togglePuzzle = useCallback(
    async (puzzle: OnCubeManageablePuzzle, enabled: boolean) => {
      if (!userId) {
        return;
      }

      await setUserPuzzleEnabled({
        userId,
        puzzleId: puzzle.id,
        enabled,
        position: puzzle.position,
      });

      if (!enabled && selectedPuzzleId === puzzle.id) {
        selectPuzzle(null);
      }

      await reloadOverview();
    },
    [userId, selectedPuzzleId, selectPuzzle, reloadOverview],
  );

  const loadMoreSolves = useCallback(async () => {
    if (!userId || !selectedPuzzleId || loadingMore || solves.length >= puzzleStats.solve_count) {
      return;
    }

    setLoadingMore(true);
    try {
      const nextPage = await fetchPuzzleSolves({
        userId,
        puzzleId: selectedPuzzleId,
        limit: HISTORY_PAGE_SIZE,
        offset: solves.length,
      });
      setSolves((prev) => {
        const existingIds = new Set(prev.map((item) => item.id));
        const uniqueNext = nextPage.filter((item) => !existingIds.has(item.id));
        return [...prev, ...uniqueNext];
      });
    } catch (err) {
      setErrorDetail(
        err instanceof Error ? err.message : 'No pudimos cargar más tiempos. Intenta de nuevo.',
      );
    } finally {
      setLoadingMore(false);
    }
  }, [userId, selectedPuzzleId, loadingMore, solves.length, puzzleStats.solve_count]);

  const saveSolve = useCallback(
    async (puzzleId: string, durationMs: number, scramble: string): Promise<OnCubeSolve> => {
      if (!userId) {
        throw new Error('Debes iniciar sesión para guardar tiempos.');
      }

      const created = await createSolve({
        userId,
        puzzleId,
        durationMs,
        scramble,
      });

      if (selectedPuzzleId === puzzleId) {
        setSolves((prev) => [created, ...prev]);
        setPuzzleStats((prev) => ({
          solve_count: prev.solve_count + 1,
          pb_ms:
            prev.pb_ms === null ? created.duration_ms : Math.min(prev.pb_ms, created.duration_ms),
        }));
      }

      // Refresh overview in background so Home/list PB and latest stay accurate.
      void reloadOverview();

      return created;
    },
    [userId, selectedPuzzleId, reloadOverview],
  );

  const removeSolve = useCallback(
    async (solveId: string) => {
      if (!userId || !selectedPuzzleId) {
        return;
      }

      await deleteSolve({ userId, solveId });
      setSolves((prev) => prev.filter((item) => item.id !== solveId));

      const [stats] = await Promise.all([fetchPuzzleStats(selectedPuzzleId), reloadOverview()]);
      setPuzzleStats(stats);
    },
    [userId, selectedPuzzleId, reloadOverview],
  );

  const selectedPuzzle = overview.find((item) => item.puzzle_id === selectedPuzzleId) ?? null;

  return {
    overview,
    manageablePuzzles,
    loadingOverview,
    errorOverview,
    reloadOverview,
    selectedPuzzleId,
    selectedPuzzle,
    setSelectedPuzzleId: selectPuzzle,
    puzzleStats,
    solves,
    loadingDetail,
    loadingMore,
    errorDetail,
    reloadDetail,
    hasMoreSolves: solves.length < puzzleStats.solve_count,
    loadMoreSolves,
    togglePuzzle,
    saveSolve,
    removeSolve,
  };
}
