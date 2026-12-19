const { app, BrowserWindow, ipcMain, dialog, shell, Menu } = require('electron');
const path = require('path');
const fs = require('fs');

const dataFile = () => path.join(app.getPath('userData'), 'journal.json');
const backupFile = () => path.join(app.getPath('userData'), 'journal.previous.json');

function readData() {
  try {
    return JSON.parse(fs.readFileSync(dataFile(), 'utf8'));
  } catch (e) {
    try {
      return JSON.parse(fs.readFileSync(backupFile(), 'utf8'));
    } catch (e2) {
      return { items: [] };
    }
  }
}
function writeData(data) {
  const file = dataFile(),
    tmp = file + '.tmp';
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  if (fs.existsSync(file)) fs.copyFileSync(file, backupFile());
  fs.renameSync(tmp, file);
  return true;
}

ipcMain.handle('store:load', () => readData());
ipcMain.handle('store:save', (_e, data) => writeData(data));
// used when the window is closing, so the last keystrokes are on disk before it goes
ipcMain.on('store:saveSync', (e, data) => {
  try {
    writeData(data);
    e.returnValue = true;
  } catch (err) {
    e.returnValue = false;
  }
});
ipcMain.handle('store:export', async (e) => {
  const d = new Date(),
    stamp =
      d.getFullYear() +
      '-' +
      String(d.getMonth() + 1).padStart(2, '0') +
      '-' +
      String(d.getDate()).padStart(2, '0');
  const r = await dialog.showSaveDialog(BrowserWindow.fromWebContents(e.sender), {
    title: 'Back up your drawers',
    defaultPath: path.join(app.getPath('documents'), 'Medicine Drawer backup ' + stamp + '.json'),
    filters: [{ name: 'Backup', extensions: ['json'] }],
  });
  if (r.canceled || !r.filePath) return null;
  fs.writeFileSync(r.filePath, JSON.stringify(readData(), null, 2));
  return path.basename(r.filePath);
});
ipcMain.handle('store:import', async (e) => {
  const r = await dialog.showOpenDialog(BrowserWindow.fromWebContents(e.sender), {
    title: 'Restore from a backup',
    properties: ['openFile'],
    filters: [{ name: 'Backup', extensions: ['json'] }],
  });
  if (r.canceled || !r.filePaths[0]) return null;
  const data = JSON.parse(fs.readFileSync(r.filePaths[0], 'utf8'));
  if (!data || !Array.isArray(data.items)) throw new Error('Not a Medicine Drawer backup');
  return data;
});
ipcMain.handle('store:reveal', () => {
  shell.showItemInFolder(dataFile());
});

function createWindow() {
  const win = new BrowserWindow({
    width: 1240,
    height: 860,
    minWidth: 420,
    minHeight: 560,
    title: 'The Medicine Drawer',
    titleBarStyle: 'hiddenInset',
    backgroundColor: '#dfe9e2',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.loadFile(path.join(__dirname, 'app', 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e) => e.preventDefault());
}

app.whenReady().then(() => {
  const isMac = process.platform === 'darwin';
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      ...(isMac ? [{ role: 'appMenu' }] : []),
      { role: 'fileMenu' },
      { role: 'editMenu' },
      { role: 'viewMenu' },
      { role: 'windowMenu' },
    ]),
  );
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
