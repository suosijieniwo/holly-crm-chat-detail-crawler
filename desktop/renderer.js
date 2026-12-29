"use strict";
const byId = id => document.getElementById(id);
const api = window.exporter;
if (api?.isMac) document.body.classList.add("mac");
const idScope = byId("scope-ids");
const idsInput = byId("conversation-ids");
let lastState;

function render(state) {
  lastState = state;
  const running = state.task === "running" || state.task === "stopping";
  const opening = state.browser === "opening" || state.browser === "closing";
  const connected = state.browser === "open";
  const byIds = idScope.checked;
  const scopeReady = byIds ? state.idExportReady : state.queryReady;
  byId("connection").textContent = scopeReady ? (byIds ? "会话 ID" : "当前查询") : connected ? "等待查询" : "连接后台";
  const browserButton = byId("open-browser");
  const needsBrowser = (!connected || !scopeReady) && !running;
  browserButton.disabled = opening;
  browserButton.classList.toggle("primary", needsBrowser);
  browserButton.classList.toggle("secondary", !needsBrowser);
  browserButton.querySelector("span").textContent = {
    closed: "打开后台", opening: "正在打开…", open: "返回后台", closing: "正在关闭…"
  }[state.browser];
  const querySummary = byId("query-summary");
  const queryHint = connected ? "设置筛选条件后，在后台点击「查询」。" : "在专用 Edge 中登录并查询。";
  if (byIds) querySummary.textContent = scopeReady ? "" : "请在专用 Edge 中登录并点击一次查询。";
  else querySummary.textContent = state.queryReady || running ? state.querySummary : queryHint;
  querySummary.hidden = !querySummary.textContent;
  byId("scope-query").disabled = idScope.disabled = idsInput.disabled = running || opening;
  idsInput.hidden = !byIds;
  const senderSelection = state.senderSelection || ["visitor", "agent"];
  for (const input of document.querySelectorAll("[data-sender]")) {
    input.checked = senderSelection.includes(input.value);
    input.disabled = running || opening;
  }
  byId("start-export").disabled = !connected || !scopeReady || (byIds && !idsInput.value.trim()) || !senderSelection.length || running || opening;
  byId("start-export").hidden = running;
  byId("stop-export").hidden = !running;
  byId("stop-export").disabled = state.task !== "running";
  byId("clear-jobs").disabled = running || opening;
  byId("clear-login").disabled = running || opening || connected;
  byId("progress-heading").hidden = state.task === "idle";
  const progress = state.progress;
  const checkingIds = progress?.checkedIds !== undefined;
  const label = {
    idle: "", running: checkingIds ? "正在核对会话 ID" : "正在导出", stopping: "正在保存进度", completed: state.complete ? "导出完成" : "已导出，部分会话未完整",
    cancelled: "已停止", error: "导出中断"
  }[state.task];
  if (byId("task-label").textContent !== label) byId("task-label").textContent = label;
  byId("task-dot").dataset.tone = state.task === "error" ? "error" : state.task === "completed" && !state.complete ? "warning" : running ? "active" : state.task === "completed" ? "success" : "idle";
  const message = state.task === "completed" && !state.complete
    ? "查看会话汇总，使用相同条件可重试。"
    : state.task === "error" || state.task === "cancelled" || (state.task === "running" && !progress) ? state.message : "";
  const taskMessage = byId("task-message");
  taskMessage.dataset.tone = state.task === "error" ? "error" : "";
  if (taskMessage.textContent !== message) taskMessage.textContent = message;
  byId("progress-details").hidden = !progress || checkingIds;
  for (const name of ["success", "partial", "failed"]) byId(`count-${name}`).textContent = progress ? progress[name].toLocaleString("zh-CN") : "—";
  const ratio = progress?.total ? Math.max(0, Math.min(100, Math.round(progress.completed / progress.total * 100))) : 0;
  const track = document.querySelector("[role=progressbar]");
  track.setAttribute("aria-valuenow", String(ratio));
  byId("progress-fill").style.width = `${ratio}%`;
  const fraction = progress ? `${(progress.checkedIds ?? progress.completed).toLocaleString("zh-CN")} / ${progress.total.toLocaleString("zh-CN")} 条会话` : "";
  track.setAttribute("aria-valuetext", fraction);
  byId("progress-fraction").textContent = fraction;
  const hasDirectory = Boolean(state.outputDir);
  byId("output-dir").hidden = !hasDirectory || Boolean(state.output);
  byId("output-dir").textContent = state.outputDir;
  byId("select-output").hidden = hasDirectory;
  byId("select-output").disabled = running || opening;
  byId("change-output").hidden = !hasDirectory;
  byId("change-output").disabled = running || opening;
  byId("open-file").hidden = !state.output;
  byId("open-folder").hidden = !hasDirectory;
  byId("result-label").textContent = state.output ? "本次导出文件" : "Excel 保存位置";
  byId("result-path").hidden = !state.output;
  byId("result-path").textContent = state.output || "";
  byId("action-feedback").textContent = "";
}

async function act(name, feedback = "action-feedback", ...args) {
  byId(feedback).textContent = "";
  try {
    const result = await api[name](...args);
    if (!result.ok) throw new Error(result.error);
    if (name === "clearJobs" || name === "clearLogin") byId(feedback).textContent = result.value ? "已清除。已导出的 Excel 保持原样。" : "已取消。";
  } catch (error) {
    byId(feedback).textContent = error instanceof Error ? error.message : String(error);
  }
}
for (const [id, action] of Object.entries({ "open-browser": "openBrowser", "stop-export": "stopExport", "select-output": "selectOutputDirectory", "change-output": "selectOutputDirectory", "open-folder": "openOutputFolder", "open-file": "openLatestFile" })) byId(id).addEventListener("click", () => { void act(action); });
byId("start-export").addEventListener("click", () => {
  const args = idScope.checked ? [idsInput.value] : [];
  void act("startExport", "action-feedback", ...args);
});
for (const input of [byId("scope-query"), idScope]) input.addEventListener("change", () => { if (lastState) render(lastState); });
idsInput.addEventListener("input", () => { if (lastState) render(lastState); });
for (const [id, action] of Object.entries({ "clear-jobs": "clearJobs", "clear-login": "clearLogin" })) byId(id).addEventListener("click", () => { void act(action, "settings-feedback"); });
async function saveSenderSelection() {
  const selection = [...document.querySelectorAll("[data-sender]")].filter(input => input.checked).map(input => input.value);
  if (!selection.length) {
    render(lastState);
    byId("action-feedback").textContent = "至少选择一种聊天内容。";
    return;
  }
  byId("action-feedback").textContent = "";
  try {
    const result = await api.setSenderSelection(selection);
    if (!result.ok) throw new Error(result.error);
  } catch (error) {
    render(lastState);
    byId("action-feedback").textContent = error instanceof Error ? error.message : String(error);
  }
}
for (const input of document.querySelectorAll("[data-sender]")) input.addEventListener("change", () => { void saveSenderSelection(); });
const settingsDialog = byId("settings-dialog");
const titlebar = document.querySelector(".titlebar");
const captionMarks = byId("settings-caption-marks");
let settingsActive = false;
async function setSettingsOpen(open) {
  const result = await api.setSettingsOpen(open);
  if (!result.ok) throw new Error(result.error);
  return result.value;
}
function resetSettingsCaption() {
  captionMarks.hidden = true;
  titlebar.style.removeProperty("--settings-caption-width");
}
byId("settings-button").addEventListener("click", async () => {
  if (settingsActive) return;
  settingsActive = true;
  byId("action-feedback").textContent = "";
  try {
    const overlay = navigator.windowControlsOverlay;
    const captionWidth = overlay?.visible ? window.innerWidth - overlay.getTitlebarAreaRect().right : 0;
    // Save the normal width before Electron removes the two disabled native buttons.
    if (captionWidth > 0) titlebar.style.setProperty("--settings-caption-width", `${captionWidth}px`);
    const maximized = await setSettingsOpen(true);
    byId("settings-maximize-mark").toggleAttribute("hidden", maximized === true);
    byId("settings-restore-mark").toggleAttribute("hidden", maximized !== true);
    captionMarks.hidden = captionWidth <= 0;
    byId("settings-feedback").textContent = "";
    settingsDialog.showModal();
  } catch (error) {
    await setSettingsOpen(false).catch(() => {});
    resetSettingsCaption();
    settingsActive = false;
    byId("action-feedback").textContent = error instanceof Error ? error.message : String(error);
  }
});
byId("close-settings").addEventListener("click", () => settingsDialog.close());
settingsDialog.addEventListener("close", async () => {
  try { await setSettingsOpen(false); }
  catch (error) { byId("action-feedback").textContent = error instanceof Error ? error.message : String(error); }
  finally {
    resetSettingsCaption();
    settingsActive = false;
  }
});
if (api) {
  api.onState(render);
  api.getState().then(result => { if (result.ok && !lastState) render(result.value); else if (!result.ok) throw new Error(result.error); }).catch(error => { byId("task-message").textContent = `启动失败：${error.message}`; });
} else {
  byId("task-message").textContent = "请从桌面应用启动工具。";
  byId("open-browser").disabled = true;
}

const glass = window.QyinGlass;
glass.configure({ reflection: "soft" });
for (const panel of document.querySelectorAll(".panel, dialog")) {
  glass.surface(panel, { material: 1 });
}
for (const button of document.querySelectorAll(".button")) {
  glass.button(button, { material: 0, wrapText: true });
}

const drop = document.querySelector(".scope-drop");
const scopes = drop.parentElement;
const queryScope = byId("scope-query");
glass.surface(drop, { material: 1, smoothing: false });
const motion = byId("drop-motion");
motion.checked = localStorage.getItem("drop-motion") !== "off";
motion.addEventListener("change", () => {
  localStorage.setItem("drop-motion", motion.checked ? "on" : "off");
});
let activeScope = idScope.checked ? idScope : queryScope;
// Keep the original glyph positions and reveal only the stroke under the glass.
const scopeInk = [...scopes.querySelectorAll("label > span")].map(label => {
  const ink = label.cloneNode(true);
  ink.className = "scope-ink";
  ink.setAttribute("aria-hidden", "true");
  label.after(ink);
  return ink;
});
let glide;
let inkFrame;
function paintScopeInk() {
  const glassRect = drop.getBoundingClientRect();
  for (const ink of scopeInk) {
    const rect = ink.getBoundingClientRect();
    const inset = [glassRect.top - rect.top, rect.right - glassRect.right,
      rect.bottom - glassRect.bottom, glassRect.left - rect.left];
    ink.style.clipPath = `inset(${inset.join("px ")}px round 999px)`;
  }
}
function syncScopeInk() {
  if (!glide || glide.playState === "finished" || glide.playState === "idle") {
    for (const ink of scopeInk) ink.style.removeProperty("clip-path");
    return;
  }
  paintScopeInk();
  inkFrame = requestAnimationFrame(syncScopeInk);
}
function moveScope(target, released = false) {
  const previous = activeScope.parentElement.getBoundingClientRect();
  const current = target.parentElement.getBoundingClientRect();
  activeScope = target;
  // Carry the current visual offset into a reversal without resizing the glass layer.
  const offset = new DOMMatrix(getComputedStyle(drop).transform);
  glide?.cancel();
  cancelAnimationFrame(inkFrame);
  drop.style.removeProperty("transform");
  const x = previous.left - current.left + offset.e;
  const y = previous.top - current.top + offset.f;
  if (!motion.checked || Math.hypot(x, y) < 1) return syncScopeInk();
  if (released) {
    glide = drop.animate([
      { transform: `translate(${x}px, ${y}px)` },
      { transform: "translate(0, 0)" }
    ], { duration: 190, easing: "cubic-bezier(.2,.8,.3,1.15)" });
    return syncScopeInk();
  }
  const vertical = Math.abs(y) > Math.abs(x);
  const frame = (distance, width, height, time, easing) => ({
    transform: `translate(${x * distance}px, ${y * distance}px) scale(${width}, ${height})`,
    offset: time, easing
  });
  glide = drop.animate([
    frame(1, offset.a, offset.d, 0, "ease-in"),
    frame(.55, vertical ? .98 : 1.1, vertical ? 1.12 : .98, .36, "ease-out"),
    frame(-.035, vertical ? 1.015 : .99, vertical ? .98 : 1.015, .77, "ease-in-out"),
    frame(0, 1, 1, 1)
  ], 380);
  syncScopeInk();
}

// Move only the lens while dragging. Commit through the native radio on release.
let drag;
scopes.addEventListener("change", event => moveScope(event.target, drag?.moved));
scopes.addEventListener("pointerdown", event => {
  if (drag || !event.isPrimary || event.button !== 0 || !event.target.matches("input:enabled")) return;
  const first = queryScope.getBoundingClientRect();
  const second = idScope.getBoundingClientRect();
  const vertical = second.top > first.bottom;
  const axis = vertical ? "clientY" : "clientX";
  const step = vertical ? second.top - first.top : second.left - first.left;
  const middle = vertical ? (first.bottom + second.top) / 2 : (first.right + second.left) / 2;
  drag = { id: event.pointerId, axis, step, middle, start: event[axis], input: event.target, moved: false };
  scopes.setPointerCapture(event.pointerId);
});
scopes.addEventListener("pointermove", event => {
  if (event.pointerId !== drag?.id || activeScope.disabled) return;
  const delta = event[drag.axis] - drag.start;
  if (!drag.moved) {
    if (Math.abs(delta) < 4) return;
    drag.moved = true;
    glide?.cancel();
    cancelAnimationFrame(inkFrame);
  }
  const start = drag.input === idScope ? drag.step : 0;
  const distance = Math.max(0, Math.min(drag.step, start + delta)) - (activeScope === idScope ? drag.step : 0);
  drop.style.transform = `translate${drag.axis === "clientY" ? "Y" : "X"}(${distance}px)`;
  paintScopeInk();
});
function finishDrag(event) {
  if (event.pointerId !== drag?.id) return;
  let target = activeScope;
  if (event.type === "pointerup" && !activeScope.disabled) {
    if (drag.moved) {
      const distance = event[drag.axis] - drag.middle;
      if (Math.abs(distance) > 1) target = distance > 0 ? idScope : queryScope;
    } else if (document.elementFromPoint(event.clientX, event.clientY) === drag.input) {
      target = drag.input;
    }
  }
  if (target !== activeScope) {
    target.focus({ preventScroll: true });
    target.click();
  } else if (drag.moved) {
    moveScope(activeScope, true);
  }
  drag = undefined;
}
scopes.addEventListener("pointerup", finishDrag);
scopes.addEventListener("pointercancel", finishDrag);
scopes.addEventListener("lostpointercapture", finishDrag);
