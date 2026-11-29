const { app, BrowserWindow, Menu, shell } = require('electron');
const path = require('path');

// Central enterprise production backend endpoint
const CENTRAL_BACKEND_URL =
  process.env.APP_URL ||
  'https://d-a-royal-xpress-technology-innovation-96646078177.europe-west2.run.app';

let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    title: 'D.A ROYAL XPRESS - Enterprise Receipt & Financial Management System',
    icon: path.join(__dirname, '../public/icons/pwa-192x192.png'),
    backgroundColor: '#0a0d14',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  });

  // Decide source: load local build if offline/packaged, or connect to central Cloud Run
  const isDev = process.env.NODE_ENV === 'development';
  const startUrl = isDev
    ? 'http://localhost:3000'
    : process.env.ELECTRON_LOAD_LOCAL === 'true'
    ? `file://${path.join(__dirname, '../dist/index.html')}`
    : CENTRAL_BACKEND_URL;

  mainWindow.loadURL(startUrl).catch(() => {
    // Fallback to local dist if central network is unreachable
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  });

  // Handle external links safely
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http:') || url.startsWith('https:') || url.startsWith('mailto:')) {
      shell.openExternal(url);
      return { action: 'deny' };
    }
    return { action: 'allow' };
  });

  // Native Application Menu
  const template = [
    {
      label: 'File',
      submenu: [
        {
          label: 'Reload System',
          accelerator: 'CmdOrCtrl+R',
          click: () => mainWindow && mainWindow.reload(),
        },
        {
          label: 'Toggle Full Screen',
          accelerator: 'F11',
          click: () => mainWindow && mainWindow.setFullScreen(!mainWindow.isFullScreen()),
        },
        { type: 'separator' },
        {
          label: 'Exit',
          accelerator: 'CmdOrCtrl+Q',
          click: () => app.quit(),
        },
      ],
    },
    {
      label: 'View',
      submenu: [
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
      ],
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'About D.A ROYAL XPRESS',
          click: () => {
            shell.openExternal(
              'https://d-a-royal-xpress-technology-innovation-96646078177.europe-west2.run.app'
            );
          },
        },
        {
          label: 'Official Support WhatsApp',
          click: () => {
            shell.openExternal('https://wa.me/233245929496');
          },
        },
      ],
    },
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
