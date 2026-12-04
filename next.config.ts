import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  reactCompiler: true,
  // next dev / build がリポジトリ直下に AGENTS.md を自動生成しないようにする（指示は CLAUDE.md に集約）
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
};

export default nextConfig;
