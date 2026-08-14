'use client';

import { useEffect, useState } from 'react';

/**
 * 一定間隔で再描画をトリガーする。
 *
 * サンプル空き状況（`sampleAvailability.ts`）は呼び出し時点の `Date` を
 * `fetchedAt` として埋め込むため、コンポーネントが再描画されない限り
 * 表示が固まって見える。このフックは setInterval で定期的に state を
 * 更新するだけで、値そのものを作り替えたり推測したりはしない
 * （実データのCollectorに差し替えたときも同じ仕組みでポーリングできる）。
 *
 * @param intervalMs 更新間隔（ミリ秒）。既定60秒。
 */
export function useAutoRefresh(intervalMs = 60_000) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);

  return now;
}
