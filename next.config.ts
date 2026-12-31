import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 방이 시제품일 때 쓰던 주소. 이미 나눈 링크가 끊기지 않게 첫 화면으로 보낸다
  redirects: async () => [{ source: "/pocket", destination: "/", permanent: false }],
};

export default nextConfig;
