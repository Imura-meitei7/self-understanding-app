import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: 'export', // ← ビルド時に out フォルダを出力させる重要設定
  images: {
    unoptimized: true, // 静的エクスポート時の画像エラー回避
  },
};

export default nextConfig;