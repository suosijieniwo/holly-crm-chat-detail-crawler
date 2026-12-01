import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser, type Page } from "playwright-core";
import { pathToFileURL } from "node:url";
import path from "node:path";
import { findEdgeExecutable } from "../../src/browser/edge-launcher.js";

let browser: Browser;
async function openUI(): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 1120, height: 760 } });
  await page.addInitScript(() => {
    const state = { browser: "closed", task: "idle", message: "先打开后台，在专用 Edge 中登录并查询。", queryReady: false, querySummary: "尚未识别查询，请先在后台点击“查询”。", outputDir: "" };
    const target = window as any;
    target.__calls = [];
    target.exporter = {
      getState: async () => ({ ok: true, value: state }),
      onState: (handler: any) => { target.__update = handler; },
      ...Object.fromEntries(["openBrowser", "stopExport", "selectOutputDirectory", "openOutputFolder", "openLatestFile", "clearJobs", "clearLogin"].map(name => [name, async () => {
        target.__calls.push(name);
        return name === "clearJobs" ? { ok: false, error: "请先停止任务" } : { ok: true, value: true };
      }])),
      startExport: async (...args: unknown[]) => { target.__calls.push(args); return { ok: true, value: true }; },
      setSenderSelection: async (selection: string[]) => { target.__calls.push({ name: "setSenderSelection", selection }); return { ok: true, value: true }; },
      setSettingsOpen: async (open: boolean) => { target.__calls.push({ name: "setSettingsOpen", open }); return { ok: true }; }
    };
    target.__state = state;
  });
  await page.goto(pathToFileURL(path.resolve("desktop/index.html")).href);
  await page.waitForFunction(() => typeof (window as any).__update === "function");
  return page;
}
beforeAll(async () => {
  browser = await chromium.launch({ executablePath: await findEdgeExecutable(), headless: true });
}, 30000);
afterAll(async () => { await browser?.close(); }, 30000);

describe("desktop UI", () => {
  it("首次可选择保存位置；导出后可打开文件和文件夹", async () => {
    const page = await openUI();
    expect(await page.locator("#output-dir").isVisible()).toBe(false);
    expect(await page.locator("#select-output").isVisible()).toBe(true);
    expect(await page.locator("#open-file").isVisible()).toBe(false);
    expect(await page.locator("#open-folder").isVisible()).toBe(false);
    await page.locator("#select-output").click();
    expect(await page.evaluate(() => (window as any).__calls)).toContain("selectOutputDirectory");
    expect(await page.locator("#select-output").isVisible()).toBe(true);
    await page.evaluate(() => (window as any).__update({ ...(window as any).__state, outputDir: "D:\\导出文件", task: "completed", output: "D:\\导出文件\\result.xlsx" }));
    expect(await page.locator("#select-output").isVisible()).toBe(false);
    expect(await page.locator("#change-output").isVisible()).toBe(true);
    expect(await page.locator("#open-file").isEnabled()).toBe(true);
    expect(await page.locator("#open-folder").isVisible()).toBe(true);
    expect(await page.locator("#result-path").textContent()).toBe("D:\\导出文件\\result.xlsx");
    expect(await page.locator("#output-dir").isVisible()).toBe(false);
    await page.locator("#change-output").click();
    expect(await page.evaluate(() => (window as any).__calls.filter((name: string) => name === "selectOutputDirectory").length)).toBe(2);
    await page.evaluate(() => (window as any).__update({ ...(window as any).__state, outputDir: "D:\\导出文件", task: "running" }));
    expect(await page.locator("#change-output").isDisabled()).toBe(true);
    await page.close();
  });
  it("默认空状态不显示虚构数据，必须识别查询后才允许开始", async () => {
    const page = await openUI();
    expect(await page.locator("#start-export").isDisabled()).toBe(true);
    expect(await page.locator("[role=progressbar]").isVisible()).toBe(false);
    expect(await page.locator("#stop-export").isVisible()).toBe(false);
    await page.locator("#open-browser").click();
    expect(await page.evaluate(() => (window as any).__calls)).toContain("openBrowser");
    await page.evaluate(() => (window as any).__update({ ...(window as any).__state, browser: "open", queryReady: true, querySummary: "2026-10-19" }));
    expect(await page.locator("#start-export").isEnabled()).toBe(true);
    expect(await page.locator("#query-summary").textContent()).toBe("2026-10-19");
    await page.close();
  });
  it("按会话 ID 和按后台筛选分别校验就绪条件，并发送对应的导出参数", async () => {
    const page = await openUI();
    const queryScope = page.locator("#scope-query");
    const idScope = page.locator("#scope-ids");
    const ids = page.locator("#conversation-ids");
    const start = page.locator("#start-export");
    await page.evaluate(() => (window as any).__update({ ...(window as any).__state, browser: "open", queryReady: true, idExportReady: false }));
    expect(await queryScope.isChecked()).toBe(true);
    expect(await ids.isHidden()).toBe(true);
    expect(await start.isEnabled()).toBe(true);

    await idScope.check();
    const pasted = " 12345678901234567890\n991,102 ";
    await ids.fill(pasted);
    expect(await start.isDisabled()).toBe(true);
    await page.evaluate(() => (window as any).__update({ ...(window as any).__state, browser: "open", queryReady: false, idExportReady: true }));
    expect(await start.isEnabled()).toBe(true);
    await start.click();
    expect(await page.evaluate(() => (window as any).__calls)).toEqual([[pasted]]);

    await page.evaluate(() => (window as any).__update({ ...(window as any).__state, browser: "open", queryReady: true, idExportReady: true, task: "running" }));
    expect(await queryScope.isDisabled()).toBe(true);
    expect(await idScope.isDisabled()).toBe(true);
    expect(await ids.isDisabled()).toBe(true);
    expect(await start.isDisabled()).toBe(true);
    await page.evaluate(() => (window as any).__update({ ...(window as any).__state, browser: "open", queryReady: true, idExportReady: true }));
    await queryScope.check();
    expect(await ids.isHidden()).toBe(true);
    await start.click();
    expect(await page.evaluate(() => (window as any).__calls)).toEqual([[pasted], []]);
    await page.close();
  });
  it("显示用户、客服、机器人选择，默认只勾选用户和客服", async () => {
    const page = await openUI();
    expect(await page.locator("#sender-visitor").isChecked()).toBe(true);
    expect(await page.locator("#sender-agent").isChecked()).toBe(true);
    expect(await page.locator("#sender-bot").isChecked()).toBe(false);
    await page.locator("#sender-bot").check();
    await page.waitForFunction(() => (window as any).__calls.some((item: any) => item.name === "setSenderSelection" && item.selection.join(",") === "visitor,agent,bot"));
    await page.evaluate(() => (window as any).__update({ ...(window as any).__state, senderSelection: ["bot"] }));
    expect(await page.locator("#sender-visitor").isChecked()).toBe(false);
    expect(await page.locator("#sender-agent").isChecked()).toBe(false);
    expect(await page.locator("#sender-bot").isChecked()).toBe(true);
    await page.close();
  });
  it("窄窗口中可分别滚动会话 ID 和工作区，标题栏保持固定", async () => {
    const page = await openUI();
    await page.setViewportSize({ width: 680, height: 540 });
    await page.locator("#scope-ids").check();
    const ids = page.locator("#conversation-ids");
    await ids.fill(Array.from({ length: 80 }, (_, index) => `DEMO-${index}`).join("\n"));
    await page.evaluate(() => (window as any).__update({
      ...(window as any).__state, browser: "open", idExportReady: true, task: "completed", complete: true,
      output: "D:\\" + "较长的保存目录".repeat(70) + "\\result.xlsx",
      progress: { total: 80, completed: 80, success: 80, partial: 0, failed: 0 }
    }));

    const main = page.getByRole("main");
    const header = page.locator(".titlebar");
    const settings = page.locator("#settings-button");
    const settingsRight = await settings.evaluate(element => element.getBoundingClientRect().right);
    await ids.evaluate(element => { element.scrollTop = 0; });
    await ids.hover();
    await page.mouse.wheel(0, 160);
    await page.waitForFunction(() => document.querySelector("#conversation-ids")!.scrollTop > 0);
    expect(await main.evaluate(element => element.scrollTop)).toBe(0);

    await main.focus();
    await page.keyboard.press("End");
    await page.waitForFunction(() => document.querySelector("main")!.scrollTop > 0);
    expect(await page.evaluate(() => document.scrollingElement!.scrollTop)).toBe(0);
    expect(await header.evaluate(element => element.getBoundingClientRect().top)).toBe(0);
    expect(await settings.evaluate(element => element.getBoundingClientRect().right)).toBe(settingsRight);
    expect(await main.evaluate(element => element.scrollWidth)).toBe(await main.evaluate(element => element.clientWidth));

    expect(await ids.evaluate(element => getComputedStyle(element, "::-webkit-scrollbar").width)).toBe("10px");
    await page.emulateMedia({ forcedColors: "active" });
    expect(await ids.evaluate(element => getComputedStyle(element, "::-webkit-scrollbar").width)).toBe("auto");
    await page.close();
  });
  it("至少保留一种导出内容，任务运行时锁定角色选择", async () => {
    const page = await openUI();
    await page.locator("#sender-visitor").click();
    await page.locator("#sender-agent").click();
    expect(await page.locator("#sender-agent").isChecked()).toBe(true);
    expect(await page.locator("#action-feedback").textContent()).toContain("至少选择");
    await page.evaluate(() => (window as any).__update({ ...(window as any).__state, task: "running" }));
    expect(await page.locator("#sender-bot").isDisabled()).toBe(true);
    await page.close();
  });
  it("真实状态驱动进度、停止和再次开始；未完整结果不冒充完整成功", async () => {
    const page = await openUI();
    await page.evaluate(() => (window as any).__update({ ...(window as any).__state, browser: "open", queryReady: true, task: "running", progress: { total: 10, completed: 4, success: 3, partial: 1, failed: 0 } }));
    expect(await page.locator("#start-export").isDisabled()).toBe(true);
    expect(await page.locator("#stop-export").isEnabled()).toBe(true);
    expect(await page.locator("#count-success").textContent()).toBe("3");
    expect(await page.locator("[role=progressbar]").getAttribute("aria-valuenow")).toBe("40");
    expect(await page.locator("[role=progressbar]").getAttribute("aria-valuetext")).toBe("4 / 10 条会话");
    await page.locator("#stop-export").click();
    expect(await page.evaluate(() => (window as any).__calls)).toContain("stopExport");
    await page.evaluate(() => (window as any).__update({ ...(window as any).__state, browser: "open", queryReady: true, task: "completed", complete: false, output: "C:\\output\\result.xlsx", message: "Excel 已生成，部分会话未完整" }));
    expect(await page.locator("#start-export").isEnabled()).toBe(true);
    expect(await page.locator("#open-file").isEnabled()).toBe(true);
    expect(await page.locator("#task-label").textContent()).toContain("未完整");
    expect(await page.locator("#task-message").textContent()).toContain("重试");
    await page.close();
  });
  it("错误以文本显示、设置可关闭，较小窗口没有横向溢出", async () => {
    const page = await openUI();
    await page.locator("#settings-button").click();
    await page.locator("#settings-dialog").waitFor({ state: "visible" });
    expect(await page.evaluate(() => (window as any).__calls)).toContainEqual({ name: "setSettingsOpen", open: true });
    await page.locator("#clear-jobs").click();
    expect(await page.locator("#settings-feedback").textContent()).toContain("请先停止任务");
    await page.keyboard.press("Escape");
    await page.locator("#settings-dialog").waitFor({ state: "hidden" });
    await page.waitForFunction(() => (window as any).__calls.some((call: { name: string; open: boolean }) => call.name === "setSettingsOpen" && call.open === false));
    await page.setViewportSize({ width: 680, height: 510 });
    await page.evaluate(() => {
      const outputDir = "D:\\" + "较长的保存目录".repeat(20);
      (window as any).__update({
        ...(window as any).__state, outputDir, output: outputDir + "\\result.xlsx",
        task: "error", message: '<img src=x onerror="alert(1)">',
        progress: { total: 15157, completed: 10120, success: 10000, partial: 100, failed: 20 }
      });
    });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    expect(await page.locator("#open-folder").isVisible()).toBe(true);
    expect(await page.locator("#task-message img").count()).toBe(0);
    expect(await page.locator("#task-message").textContent()).toContain("<img");
    await page.close();
  });
});
