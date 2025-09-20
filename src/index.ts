#!/usr/bin/env node

/**
 * Cursor API Testing MCP - 主入口文件
 * 启动 MCP 服务器
 */

import { startServer } from "./server.js";

// 启动服务器
async function main(): Promise<void> {
  try {
    await startServer();
  } catch (error) {
    console.error("❌ 启动 MCP 服务器失败:", error);
    process.exit(1);
  }
}

// 处理未捕获的异常
process.on('uncaughtException', (error) => {
  console.error('❌ 未捕获的异常:', error);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('❌ 未处理的 Promise 拒绝:', reason);
  process.exit(1);
});

// 启动应用
main().catch(console.error);
