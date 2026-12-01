import { EventEmitter } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import ExcelJS from "exceljs";
import { expect, it, vi } from "vitest";
import type { ActionRequestTemplate } from "../../src/browser/action-request.js";
import { DesktopController } from "../../src/desktop/controller.js";
import { createDesktopRuntime } from "../../src/desktop/runtime.js";

const { launch } = vi.hoisted(() => ({ launch: vi.fn() }));
vi.mock("../../src/browser/edge-launcher.js", () => ({ launchDedicatedEdge: launch }));
vi.mock("../../src/config/constants.js", async original => ({ ...await original<object>(), GLOBAL_REQUEST_INTERVAL_MS: 0 }));

it("只导出精确匹配的 ID，长 ID 按文本保留，连续未匹配仍写入汇总", async () => {
  const firstId = "00012345678901234567890";
  const lastId = "2";
  const missing = ["3", "4", "5", "6", "7"];
  const submitted = [firstId, ...missing, lastId];
  const matched = new Set([firstId, lastId]);
  const received: Array<{ action: string; data: Record<string, unknown> }> = [];
  const template: ActionRequestTemplate = {
    method: "POST", url: "https://a8.7x24cc.com/action", action: "app.media.queryChatRecord",
    data: { page: 3, limit: 10, create_begin_time: "2026-11-30", Status: "assign", IsNewMediaSessionLargeData: true }, envelope: {}
  };
  const page = Object.assign(new EventEmitter(), {
    isClosed: () => false,
    url: () => "https://a8.7x24cc.com/#/media/chat_record_advanced_query",
    locator: () => ({ count: async () => 1 }),
    goto: vi.fn(),
    mainFrame: () => undefined,
    async evaluate(_fn: unknown, { envelope }: { envelope: Record<string, string> }) {
      const { action } = envelope;
      const data = JSON.parse(envelope.data!);
      received.push({ action: action!, data });
      if (action === template.action) {
        const list = [{ SequenceId: "extra" }];
        if (matched.has(data.SequenceId)) list.push({ SequenceId: data.SequenceId });
        return { status: 200, ok: true, body: { success: true, count: list.length, list } };
      }
      return { status: 200, ok: true, body: { success: true, list: [{ MsgId: "m1", Mode: "receive", Content: "测试消息" }] } };
    }
  });
  const context = Object.assign(new EventEmitter(), { pages: () => [page], close: vi.fn(async () => {}) });
  launch.mockResolvedValue(context);
  const dir = await mkdtemp(path.join(tmpdir(), "chat-export-ids-"));
  const runtime = createDesktopRuntime(path.resolve("config/site-contract.local.json"), { appRoot: dir, profileDir: path.join(dir, "profile"), jobsDir: path.join(dir, "jobs"), outputDir: dir });
  const controller = new DesktopController(runtime);
  try {
    await controller.openBrowser();
    await expect(controller.startExport(firstId)).rejects.toThrow(/查询/);
    page.emit("response", {
      status: () => 200,
      request: () => ({ method: () => "POST", url: () => template.url, postData: () => new URLSearchParams({ action: template.action, data: JSON.stringify(template.data) }).toString() }),
      json: async () => ({ success: true })
    });
    await vi.waitFor(() => expect(controller.getState().idExportReady).toBe(true));
    await expect(controller.startExport("1.0123E+19")).rejects.toThrow(/科学计数法/);
    await controller.startExport(`${submitted.join("，\n")}\t${firstId}`);
    const state = controller.getState();
    expect(state).toMatchObject({ task: "completed", complete: false, progress: { total: 7, completed: 7, success: 2, failed: 5 } });
    const workbook = await new ExcelJS.Workbook().xlsx.readFile(state.output!);
    const summary = workbook.getWorksheet("会话汇总")!;
    const details = workbook.getWorksheet("消息明细")!;
    expect(summary.getColumn(1).values!.slice(2)).toEqual(submitted);
    expect(summary.getCell("N3").value).toBe("未匹配");
    expect(details.getColumn(1).values!.slice(2)).toEqual([firstId, lastId]);
    const listRequests = received.filter(entry => entry.action === template.action).map(entry => entry.data);
    expect(listRequests).toEqual(submitted.map(SequenceId => ({ SequenceId, page: 1, limit: 10, IsNewMediaSessionLargeData: true })));
    expect(received.filter(entry => entry.action === "app.media.getSessionRecord").map(entry => entry.data.SequenceID)).toEqual([firstId, lastId]);

    received.length = 0;
    matched.delete(lastId);
    matched.add(missing[0]!);
    await controller.startExport(submitted.toReversed().join("\n"));
    const resumed = await new ExcelJS.Workbook().xlsx.readFile(controller.getState().output!);
    expect(resumed.getWorksheet("会话汇总")!.getColumn(1).values!.slice(2)).toEqual(submitted.toReversed());
    expect(resumed.getWorksheet("消息明细")!.getColumn(1).values!.slice(2)).toEqual([missing[0], firstId]);
    expect(received.filter(entry => entry.action === "app.media.getSessionRecord").map(entry => entry.data.SequenceID)).toEqual([missing[0]]);
  } finally {
    await controller.close();
    await rm(dir, { recursive: true, force: true });
  }
});
