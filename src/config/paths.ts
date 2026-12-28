import { homedir } from "node:os";
import path from "node:path";

import type { AppPaths } from "../domain/types.js";

export function resolveAppPaths(): AppPaths {
  const mac = process.platform === "darwin";
  const localAppData = mac ? path.join(homedir(), "Library", "Application Support") : process.env.LOCALAPPDATA;
  const userProfile = mac ? homedir() : process.env.USERPROFILE;

  if (!localAppData) {
    throw new Error("缺少环境变量 LOCALAPPDATA，无法确定运行数据目录。");
  }

  if (!userProfile) {
    throw new Error("缺少环境变量 USERPROFILE，无法确定桌面导出目录。");
  }

  const appRoot = path.join(localAppData, "CustomerChatExporter");

  return {
    appRoot,
    profileDir: path.join(appRoot, "edge-profile"),
    jobsDir: path.join(appRoot, "jobs"),
    outputDir: path.join(userProfile, "Desktop", "客服聊天记录导出")
  };
}
