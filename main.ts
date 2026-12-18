// Fastest Bulk IBAN Checksum Validator (Node 22).
// Single pass over the raw input bytes: spaces skipped, a-z upper-cased,
// pattern and length checked by position, ISO 13616 mod-97 accumulated
// over the rearranged string (suffix streamed, first four characters
// appended at line end). Answers are written straight into a
// preallocated output buffer; no per-line strings are allocated.
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from "node:fs";

function loadInput(): { data: Buffer; stem: string | null } {
  try {
    const names = readdirSync("/input").filter((n) => n.endsWith(".in")).sort();
    if (names.length > 0) {
      return { data: readFileSync("/input/" + names[0]), stem: names[0].slice(0, -3) };
    }
  } catch {}
  return { data: readFileSync(0), stem: null };
}

const { data, stem } = loadInput();
const len = data.length;

// Count lines: every LF ends a line; a trailing partial line counts too.
let lines = 0;
for (let i = 0; i < len; i++) if (data[i] === 10) lines++;
if (len > 0 && data[len - 1] !== 10) lines++;

const out = Buffer.allocUnsafe(lines * 11);
let o = 0;

// Per-line state.
let pos = 0;        // characters seen (spaces removed)
let c0 = 0, c1 = 0; // first two characters, upper-cased
let f0 = 0, f1 = 0, f2 = 0, f3 = 0; // first four characters
let ok = true;      // pattern still matches
let mod = 0;        // mod-97 of the suffix (characters from position 4)

function finishLine(): void {
  const ccOk = c0 >= 65 && c0 <= 90 && c1 >= 65 && c1 <= 90;
  out[o++] = ccOk ? c0 : 88; // 'X'
  out[o++] = ccOk ? c1 : 88;
  out[o++] = 32;
  let valid = false;
  if (ccOk && ok && pos >= 15 && pos <= 34) {
    // Append the first four characters to the streamed suffix
    // (letters expand to two digits: A=10 .. Z=35), unrolled so no
    // per-line array is allocated.
    let m = (mod * 100 + (f0 - 55)) % 97;
    m = (m * 100 + (f1 - 55)) % 97;
    m = (m * 10 + (f2 - 48)) % 97;
    m = (m * 10 + (f3 - 48)) % 97;
    valid = m === 1;
  }
  if (valid) {
    out[o++] = 86; out[o++] = 65; out[o++] = 76; out[o++] = 73; out[o++] = 68; // VALID
  } else {
    out[o++] = 73; out[o++] = 78; out[o++] = 86; out[o++] = 65;
    out[o++] = 76; out[o++] = 73; out[o++] = 68; // INVALID
  }
  out[o++] = 10;
  pos = 0; c0 = 0; c1 = 0; f0 = 0; f1 = 0; f2 = 0; f3 = 0;
  ok = true; mod = 0;
}

for (let i = 0; i < len; i++) {
  let ch = data[i];
  if (ch === 10) { finishLine(); continue; }
  if (ch === 32) continue;               // spaces are removed
  if (ch >= 97 && ch <= 122) ch -= 32;   // upper-case a-z
  const isLetter = ch >= 65 && ch <= 90;
  const isDigit = ch >= 48 && ch <= 57;
  if (pos === 0) { c0 = ch; f0 = ch; if (!isLetter) ok = false; }
  else if (pos === 1) { c1 = ch; f1 = ch; if (!isLetter) ok = false; }
  else if (pos === 2) { f2 = ch; if (!isDigit) ok = false; }
  else if (pos === 3) { f3 = ch; if (!isDigit) ok = false; }
  else {
    if (!isLetter && !isDigit) ok = false;
    else if (isLetter) mod = (mod * 100 + (ch - 55)) % 97;
    else mod = (mod * 10 + (ch - 48)) % 97;
  }
  pos++;
}
if (len > 0 && data[len - 1] !== 10) finishLine();

const result = out.subarray(0, o);
if (stem !== null) {
  mkdirSync("/output", { recursive: true });
  writeFileSync("/output/" + stem + ".out", result);
} else {
  process.stdout.write(result);
}
