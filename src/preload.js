const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('aura', {
  // Health
  checkLMHealth: () => ipcRenderer.invoke('lm-health-check'),

  // Classification
  classifyMode: (transcript) => ipcRenderer.invoke('classify-mode', transcript),

  // Streaming chat — fire and listen
  streamChat: (transcript, history, mode, tone) => {
    ipcRenderer.send('stream-chat', { transcript, history, mode, tone });
  },
  onStreamToken: (cb) => {
    const handler = (_event, token) => cb(token);
    ipcRenderer.on('stream-token', handler);
    return () => ipcRenderer.removeListener('stream-token', handler);
  },
  onStreamDone: (cb) => {
    const handler = () => cb();
    ipcRenderer.once('stream-done', handler);
    return () => ipcRenderer.removeListener('stream-done', handler);
  },
  onStreamError: (cb) => {
    const handler = (_event, msg) => cb(msg);
    ipcRenderer.once('stream-error', handler);
    return () => ipcRenderer.removeListener('stream-error', handler);
  },

  // Window controls
  minimize: () => ipcRenderer.send('window-minimize'),
  close: () => ipcRenderer.send('window-close'),
});
