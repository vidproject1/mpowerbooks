const { app, BrowserWindow, ipcMain, dialog, Menu } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWindow;

function getDbFilePath() {
  return path.join(app.getPath('userData'), 'mpowerbooks-db.json');
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1120,
    minHeight: 720,
    backgroundColor: '#F8FAFC',
    title: 'MPowerBooks — Accounting Practice & SME Platform',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  // Clean native menu bar for desktop productivity
  const menuTemplate = [
    {
      label: 'File',
      submenu: [
        {
          label: 'Print / Export PDF',
          accelerator: 'CmdOrCtrl+P',
          click: () => mainWindow?.webContents.print({ printBackground: true }),
        },
        { type: 'separator' },
        { role: 'quit' },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { role: 'togglefullscreen' },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(menuTemplate));

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

ipcMain.handle('mpower:save-pdf', async (_event, defaultName) => {
  if (!mainWindow) return { canceled: true };
  const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
    title: 'Save PDF Document',
    defaultPath: defaultName || 'MPowerBooks-Document.pdf',
    filters: [{ name: 'PDF Document', extensions: ['pdf'] }],
  });
  if (canceled || !filePath) return { canceled: true };

  const pdfBuffer = await mainWindow.webContents.printToPDF({
    printBackground: true,
    pageSize: 'A4',
    margins: { top: 0.4, bottom: 0.4, left: 0.4, right: 0.4 },
  });
  fs.writeFileSync(filePath, pdfBuffer);
  return { canceled: false, filePath };
});

ipcMain.handle('mpower:save-file', async (_event, { defaultName, content, filterName, extensions }) => {
  if (!mainWindow) return { canceled: true };
  const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
    title: 'Export File',
    defaultPath: defaultName || 'export.csv',
    filters: [{ name: filterName || 'File', extensions: extensions || ['csv'] }],
  });
  if (canceled || !filePath) return { canceled: true };
  fs.writeFileSync(filePath, content, 'utf8');
  return { canceled: false, filePath };
});

ipcMain.handle('mpower:print', async () => {
  mainWindow?.webContents.print({ printBackground: true });
  return true;
});

ipcMain.handle('mpower:db-load', async () => {
  const dbPath = getDbFilePath();
  try {
    if (!fs.existsSync(dbPath)) {
      return { ok: true, data: null, dbPath };
    }
    const raw = fs.readFileSync(dbPath, 'utf8');
    return { ok: true, data: JSON.parse(raw), dbPath };
  } catch (err) {
    return { ok: false, data: null, dbPath, error: String(err) };
  }
});

ipcMain.handle('mpower:db-save', async (_event, payload) => {
  const dbPath = getDbFilePath();
  try {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    fs.writeFileSync(dbPath, JSON.stringify(payload, null, 2), 'utf8');
    return { ok: true, dbPath };
  } catch (err) {
    return { ok: false, dbPath, error: String(err) };
  }
});

ipcMain.handle('mpower:db-info', async () => {
  return { dbPath: getDbFilePath(), userDataDir: app.getPath('userData') };
});

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
