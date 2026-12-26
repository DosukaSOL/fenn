'use strict';

const ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

/** Decodes base58 and returns the byte length, or -1 if the text is not base58. */
function base58Length(text) {
  const bytes = [0];
  for (const char of text) {
    let carry = ALPHABET.indexOf(char);
    if (carry < 0) return -1;
    for (let i = 0; i < bytes.length; i += 1) {
      carry += bytes[i] * 58;
      bytes[i] = carry & 0xff;
      carry >>= 8;
    }
    while (carry > 0) {
      bytes.push(carry & 0xff);
      carry >>= 8;
    }
  }
  let leadingZeros = 0;
  while (leadingZeros < text.length - 1 && text[leadingZeros] === '1') leadingZeros += 1;
  return bytes.length + leadingZeros;
}

/** True when the text is a well-formed Solana address (32 bytes of base58). */
function isAddress(text) {
  return typeof text === 'string' && text.length >= 32 && text.length <= 44 && base58Length(text) === 32;
}

/** Accepts a bare address or a pasted link and returns the first address in it, or null. */
function findAddress(input) {
  if (typeof input !== 'string' || input.length > 2000) return null;
  const candidates = input.match(/[1-9A-HJ-NP-Za-km-z]{32,44}/g) || [];
  return candidates.find(isAddress) || null;
}

module.exports = { isAddress, findAddress };
