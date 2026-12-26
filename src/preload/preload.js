'use strict';

const { contextBridge, ipcRenderer } = require('electron');

const listen = (channel) => (callback) => { ipcRenderer.on(channel, (_event, value) => callback(value)); };

/** Everything the windows are able to do. There is no way to read a saved key back. */
contextBridge.exposeInMainWorld('app', {
  state: () => ipcRenderer.invoke('state'),
  settings: (patch) => ipcRenderer.invoke('settings', patch),
  secret: (name, value) => ipcRenderer.invoke('secret', name, value),
  check: (input) => ipcRenderer.invoke('check', input),
  report: (mint) => ipcRenderer.invoke('report', mint),
  explain: (mint) => ipcRenderer.invoke('explain', mint),
  ask: (mint, question) => ipcRenderer.invoke('ask', mint, question),
  models: () => ipcRenderer.invoke('models'),
  openLink: (mint, id) => ipcRenderer.invoke('open-link', mint, id),
  openPage: (id) => ipcRenderer.invoke('open-page', id),
  openPanel: (tab, mint) => ipcRenderer.invoke('open-panel', tab, mint),
  copy: (mint) => ipcRenderer.invoke('copy', mint),
  watch: (mint, on) => ipcRenderer.invoke('watch', mint, on),
  scanNow: () => ipcRenderer.invoke('scan-now'),
  dismiss: () => ipcRenderer.invoke('dismiss'),
  petMenu: () => ipcRenderer.invoke('pet-menu'),
  petHover: (over) => ipcRenderer.invoke('pet-hover', over),
  petDrag: (phase) => ipcRenderer.invoke('pet-drag', phase),
  onState: listen('state'),
  onPet: listen('pet:state'),
  onChime: listen('pet:chime'),
  onStep: listen('check:step'),
  onGo: listen('panel:go'),
});
