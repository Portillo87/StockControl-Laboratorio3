const { app, BrowserWindow, shell } = require("electron");
const path = require("node:path");
const { appUrl: packagedUrl } = require("./config.json");
function createWindow() {
  const win = new BrowserWindow({
    width: 1250,
    height: 850,
    minWidth: 780,
    minHeight: 600,
    title: "StockControl",
    backgroundColor: "#f6f8fc",
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  });
  const appUrl =
    process.env.ELECTRON_START_URL || process.env.APP_URL || packagedUrl;
  if (
    !/^https:\/\//.test(appUrl) &&
    !/^http:\/\/localhost(?::\d+)?(?:\/|$)/.test(appUrl)
  )
    throw Error("La aplicación debe utilizar HTTPS fuera de localhost.");
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (event, url) => {
    if (new URL(url).origin !== new URL(appUrl).origin) event.preventDefault();
  });
  win.loadURL(appUrl);
}
app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
