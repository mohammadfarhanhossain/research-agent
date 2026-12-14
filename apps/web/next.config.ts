import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@researchlab/config", "@researchlab/database", "@researchlab/auth"],
  /* config options here */
};

export default nextConfig;
