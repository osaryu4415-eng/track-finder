import { ImageResponse } from 'next/og';
import { SITE_NAME } from '@/lib/site';

export const runtime = 'nodejs';
export const alt = 'Track Finder — 全国の陸上競技場を探す';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

/**
 * SNS共有用のOGP画像。
 *
 * 陸上トラック（同心の楕円レーン）を背景に、サービス名と用途を載せる。
 * 外部フォント・外部画像を読み込まないため、ネットワークに依存せずビルドできる。
 */
export default function OpengraphImage() {
  // トラックのレーンを内側から外側へ。楕円を重ねてトラックらしさを出す。
  const lanes = [0, 1, 2, 3, 4, 5];

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          position: 'relative',
          background: 'linear-gradient(135deg, #0c4a6e 0%, #075985 55%, #0369a1 100%)',
          fontFamily: 'sans-serif',
          overflow: 'hidden',
        }}
      >
        {/* 陸上トラック（右側に大きく配置、一部を画面外へ出して動きを出す） */}
        <div
          style={{
            position: 'absolute',
            right: -180,
            top: 60,
            width: 760,
            height: 520,
            display: 'flex',
          }}
        >
          {lanes.map((i) => (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: i * 26,
                top: i * 18,
                width: 760 - i * 52,
                height: 520 - i * 36,
                border: '3px solid rgba(255,255,255,0.16)',
                borderRadius: 9999,
              }}
            />
          ))}
        </div>

        {/* テキスト（z-indexはImageResponseで未対応。トラックより後に置くことで前面に描画する） */}
        <div style={{ display: 'flex', flexDirection: 'column', padding: '0 80px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
            <div style={{ fontSize: 76 }}>🏃</div>
            <div style={{ fontSize: 84, fontWeight: 800, color: '#ffffff', letterSpacing: -2 }}>
              {SITE_NAME}
            </div>
          </div>

          <div style={{ display: 'flex', fontSize: 46, color: '#e0f2fe', marginTop: 24, fontWeight: 600 }}>
            全国の陸上競技場を探す
          </div>

          <div style={{ display: 'flex', fontSize: 27, color: '#bae6fd', marginTop: 28, lineHeight: 1.5 }}>
            JAAF公認・非公認の競技場を、個人利用の可否・料金・利用時間から検索
          </div>

          <div
            style={{
              display: 'flex',
              marginTop: 40,
              padding: '12px 24px',
              background: 'rgba(255,255,255,0.12)',
              borderRadius: 9999,
              fontSize: 23,
              color: '#f0f9ff',
              alignSelf: 'flex-start',
            }}
          >
            公式情報で確認できない項目は「記載なし」と明示
          </div>
        </div>
      </div>
    ),
    size,
  );
}
