'use strict';

/**
 * API keys, locked with the operating system's own vault (Keychain on macOS,
 * DPAPI on Windows, the keyring on Linux). When no real vault is available the
 * keys stay in memory and are gone when Fenn closes: never plain text on disk.
 *
 * Windows only ever learn whether a key exists, never what it is.
 */
class Secrets {
  constructor({ file, vault }) {
    this.file = file;
    this.vault = vault;
    this.memory = {};
    this.stored = file.read({});
    if (typeof this.stored !== 'object' || this.stored === null || Array.isArray(this.stored)) this.stored = {};
  }

  get persistent() {
    if (!this.vault.isEncryptionAvailable()) return false;
    // Linux without a keyring falls back to a fixed password, which protects nothing.
    return this.vault.getSelectedStorageBackend?.() !== 'basic_text';
  }

  set(name, value) {
    delete this.stored[name];
    delete this.memory[name];
    if (value) {
      if (this.persistent) this.stored[name] = this.vault.encryptString(value).toString('base64');
      else this.memory[name] = value;
    }
    this.file.write(this.stored);
  }

  get(name) {
    if (Object.hasOwn(this.memory, name)) return this.memory[name];
    if (!Object.hasOwn(this.stored, name)) return '';
    try { return this.vault.decryptString(Buffer.from(this.stored[name], 'base64')); } catch { return ''; }
  }

  has(name) {
    return Object.hasOwn(this.memory, name) || Object.hasOwn(this.stored, name);
  }
}

module.exports = { Secrets };
