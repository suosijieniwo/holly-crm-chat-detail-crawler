const { contextBridge, ipcRenderer } = require("electron");
const names = ["getState", "openBrowser", "stopExport", "selectOutputDirectory", "openOutputFolder", "openLatestFile", "clearJobs", "clearLogin"];
contextBridge.exposeInMainWorld("exporter", {
  isMac: process.platform === "darwin",
  ...Object.fromEntries(names.map(name => [name, () => ipcRenderer.invoke(`exporter:${name}`)])),
  startExport(conversationIds) { return ipcRenderer.invoke("exporter:startExport", conversationIds); },
  setSenderSelection(selection) { return ipcRenderer.invoke("exporter:setSenderSelection", selection); },
  setSettingsOpen(open) { return ipcRenderer.invoke("exporter:setSettingsOpen", open); },
  onState(handler) {
    const listener = (_event, state) => handler(state);
    ipcRenderer.on("exporter:state", listener);
    return () => ipcRenderer.removeListener("exporter:state", listener);
  }
});
