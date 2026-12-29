/* Baseline JPEG encoder (4:4:4) that takes the picture strip by strip.
   Used only when a photo is too large for the browser's canvas, so it can still be saved
   at its original size. */
(function () {
  'use strict';
  const LM = (window.LM = window.LM || {});

  const ZIGZAG = [0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40, 48, 41, 34, 27, 20,
    13, 6, 7, 14, 21, 28, 35, 42, 49, 56, 57, 50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51, 58, 59, 52, 45, 38, 31,
    39, 46, 53, 60, 61, 54, 47, 55, 62, 63];
  const Q_LUMA = [16, 11, 10, 16, 24, 40, 51, 61, 12, 12, 14, 19, 26, 58, 60, 55, 14, 13, 16, 24, 40, 57, 69, 56,
    14, 17, 22, 29, 51, 87, 80, 62, 18, 22, 37, 56, 68, 109, 103, 77, 24, 35, 55, 64, 81, 104, 113, 92, 49, 64, 78,
    87, 103, 121, 120, 101, 72, 92, 95, 98, 112, 100, 103, 99];
  const Q_CHROMA = [17, 18, 24, 47, 99, 99, 99, 99, 18, 21, 26, 66, 99, 99, 99, 99, 24, 26, 56, 99, 99, 99, 99, 99,
    47, 66, 99, 99, 99, 99, 99, 99];
  while (Q_CHROMA.length < 64) Q_CHROMA.push(99);

  const DC_L_N = [0, 1, 5, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0];
  const DC_C_N = [0, 3, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0];
  const DC_V = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  const AC_L_N = [0, 2, 1, 3, 3, 2, 4, 3, 5, 5, 4, 4, 0, 0, 1, 0x7d];
  const AC_C_N = [0, 2, 1, 2, 4, 4, 3, 4, 7, 5, 4, 4, 0, 1, 2, 0x77];
  const hex = (s) => s.match(/../g).map((h) => parseInt(h, 16));
  const AC_L_V = hex(
    '0102030004110512213141061351610722711432' + '8191a1082342b1c11552d1f02433627282090a16' +
    '1718191a25262728292a3435363738393a434445' + '464748494a535455565758595a63646566676869' +
    '6a737475767778797a838485868788898a929394' + '95969798999aa2a3a4a5a6a7a8a9aab2b3b4b5b6' +
    'b7b8b9bac2c3c4c5c6c7c8c9cad2d3d4d5d6d7d8' + 'd9dae1e2e3e4e5e6e7e8e9eaf1f2f3f4f5f6f7f8' + 'f9fa');
  const AC_C_V = hex(
    '0001020311040521310612415107617113223281' + '08144291a1b1c109233352f0156272d10a162434' +
    'e125f11718191a262728292a35363738393a4344' + '45464748494a535455565758595a636465666768' +
    '696a737475767778797a82838485868788898a92' + '939495969798999aa2a3a4a5a6a7a8a9aab2b3b4' +
    'b5b6b7b8b9bac2c3c4c5c6c7c8c9cad2d3d4d5d6' + 'd7d8d9dae2e3e4e5e6e7e8e9eaf2f3f4f5f6f7f8' + 'f9fa');

  function huffTable(counts, values) {
    const table = [];
    let code = 0;
    let k = 0;
    for (let len = 1; len <= 16; len++) {
      for (let i = 0; i < counts[len - 1]; i++) table[values[k++]] = [code++, len];
      code <<= 1;
    }
    return table;
  }

  const COS = new Float32Array(64);
  for (let u = 0; u < 8; u++) {
    for (let x = 0; x < 8; x++) {
      COS[u * 8 + x] = 0.5 * (u ? 1 : Math.SQRT1_2) * Math.cos(((2 * x + 1) * u * Math.PI) / 16);
    }
  }

  class JpegStripEncoder {
    constructor(width, height, quality) {
      this.width = width;
      this.height = height;
      const scale = quality < 50 ? 5000 / quality : 200 - quality * 2;
      const scaleTable = (t) => t.map((v) => Math.min(255, Math.max(1, Math.floor((v * scale + 50) / 100))));
      this.q = [scaleTable(Q_LUMA), scaleTable(Q_CHROMA)];
      this.dc = [huffTable(DC_L_N, DC_V), huffTable(DC_C_N, DC_V)];
      this.ac = [huffTable(AC_L_N, AC_L_V), huffTable(AC_C_N, AC_C_V)];
      this.parts = [];
      this.buf = new Uint8Array(1 << 16);
      this.pos = 0;
      this.bits = 0;
      this.nbits = 0;
      this.prev = [0, 0, 0];
      this.tmp = new Float32Array(64);
      this.blocks = [new Float32Array(64), new Float32Array(64), new Float32Array(64)];
      this.coef = new Int32Array(64);
      this.header();
    }

    byte(b) {
      if (this.pos === this.buf.length) { this.parts.push(this.buf); this.buf = new Uint8Array(1 << 16); this.pos = 0; }
      this.buf[this.pos++] = b;
    }
    word(w) { this.byte(w >> 8); this.byte(w & 255); }

    header() {
      this.word(0xffd8);
      this.word(0xffe0); this.word(16);
      [74, 70, 73, 70, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0].forEach((b) => this.byte(b));
      this.word(0xffdb); this.word(2 + 65 * 2);
      this.q.forEach((t, i) => { this.byte(i); ZIGZAG.forEach((z) => this.byte(t[z])); });
      this.word(0xffc0); this.word(17); this.byte(8); this.word(this.height); this.word(this.width); this.byte(3);
      [[1, 0], [2, 1], [3, 1]].forEach(([id, t]) => { this.byte(id); this.byte(0x11); this.byte(t); });
      const sets = [[0x00, DC_L_N, DC_V], [0x10, AC_L_N, AC_L_V], [0x01, DC_C_N, DC_V], [0x11, AC_C_N, AC_C_V]];
      this.word(0xffc4); this.word(2 + sets.reduce((n, s) => n + 17 + s[2].length, 0));
      sets.forEach(([cls, counts, values]) => {
        this.byte(cls);
        counts.forEach((c) => this.byte(c));
        values.forEach((v) => this.byte(v));
      });
      this.word(0xffda); this.word(12); this.byte(3);
      [[1, 0x00], [2, 0x11], [3, 0x11]].forEach(([id, t]) => { this.byte(id); this.byte(t); });
      this.byte(0); this.byte(63); this.byte(0);
    }

    put(code, len) {
      this.bits = (this.bits << len) | (code & ((1 << len) - 1));
      this.nbits += len;
      while (this.nbits >= 8) {
        const b = (this.bits >> (this.nbits - 8)) & 255;
        this.byte(b);
        if (b === 255) this.byte(0);
        this.nbits -= 8;
      }
      this.bits &= (1 << this.nbits) - 1;
    }

    block(px, comp) {
      const tmp = this.tmp;
      const coef = this.coef;
      const t = comp ? 1 : 0;
      const q = this.q[t];
      for (let y = 0; y < 8; y++) {
        const r = y * 8;
        for (let u = 0; u < 8; u++) {
          const c = u * 8;
          tmp[r + u] = px[r] * COS[c] + px[r + 1] * COS[c + 1] + px[r + 2] * COS[c + 2] + px[r + 3] * COS[c + 3] +
            px[r + 4] * COS[c + 4] + px[r + 5] * COS[c + 5] + px[r + 6] * COS[c + 6] + px[r + 7] * COS[c + 7];
        }
      }
      for (let v = 0; v < 8; v++) {
        const c = v * 8;
        for (let u = 0; u < 8; u++) {
          const s = tmp[u] * COS[c] + tmp[8 + u] * COS[c + 1] + tmp[16 + u] * COS[c + 2] + tmp[24 + u] * COS[c + 3] +
            tmp[32 + u] * COS[c + 4] + tmp[40 + u] * COS[c + 5] + tmp[48 + u] * COS[c + 6] + tmp[56 + u] * COS[c + 7];
          coef[c + u] = Math.round(s / q[c + u]);
        }
      }
      const diff = coef[0] - this.prev[comp];
      this.prev[comp] = coef[0];
      const size = (v) => 32 - Math.clz32(Math.abs(v));
      const n = size(diff);
      this.put(this.dc[t][n][0], this.dc[t][n][1]);
      if (n) this.put(diff < 0 ? diff - 1 : diff, n);
      let run = 0;
      const ac = this.ac[t];
      for (let i = 1; i < 64; i++) {
        const v = coef[ZIGZAG[i]];
        if (!v) { run++; continue; }
        while (run > 15) { this.put(ac[0xf0][0], ac[0xf0][1]); run -= 16; }
        const s = size(v);
        const sym = (run << 4) | s;
        this.put(ac[sym][0], ac[sym][1]);
        this.put(v < 0 ? v - 1 : v, s);
        run = 0;
      }
      if (run) this.put(ac[0][0], ac[0][1]);
    }

    /* rgba: pixels of `rows` full-width rows. Every strip but the last must have rows divisible by 8. */
    strip(rgba, rows) {
      const w = this.width;
      const [Y, Cb, Cr] = this.blocks;
      for (let by = 0; by < rows; by += 8) {
        for (let bx = 0; bx < w; bx += 8) {
          for (let y = 0; y < 8; y++) {
            const sy = Math.min(rows - 1, by + y);
            for (let x = 0; x < 8; x++) {
              const i = (sy * w + Math.min(w - 1, bx + x)) * 4;
              const r = rgba[i];
              const g = rgba[i + 1];
              const b = rgba[i + 2];
              const o = y * 8 + x;
              Y[o] = 0.299 * r + 0.587 * g + 0.114 * b - 128;
              Cb[o] = -0.168736 * r - 0.331264 * g + 0.5 * b;
              Cr[o] = 0.5 * r - 0.418688 * g - 0.081312 * b;
            }
          }
          this.block(Y, 0);
          this.block(Cb, 1);
          this.block(Cr, 2);
        }
      }
    }

    finish() {
      if (this.nbits) this.put(0x7f, 8 - this.nbits);
      this.word(0xffd9);
      this.parts.push(this.buf.subarray(0, this.pos));
      return new Blob(this.parts, { type: 'image/jpeg' });
    }
  }

  LM.JpegStripEncoder = JpegStripEncoder;
})();
