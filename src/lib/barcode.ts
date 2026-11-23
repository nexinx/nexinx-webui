/**
 * Minimal barcode encoder for on-screen display: EAN-13 / UPC-A / EAN-8 for retail
 * barcodes, Code 128 (set B) for anything else. Returns the module pattern ("1" = bar).
 */

const EAN_L = [
  '0001101',
  '0011001',
  '0010011',
  '0111101',
  '0100011',
  '0110001',
  '0101111',
  '0111011',
  '0110111',
  '0001011',
]
const EAN_G = [
  '0100111',
  '0110011',
  '0011011',
  '0100001',
  '0011101',
  '0111001',
  '0000101',
  '0010001',
  '0001001',
  '0010111',
]
const EAN_R = [
  '1110010',
  '1100110',
  '1101100',
  '1000010',
  '1011100',
  '1001110',
  '1010000',
  '1000100',
  '1001000',
  '1110100',
]
const EAN13_PARITY = [
  'LLLLLL',
  'LLGLGG',
  'LLGGLG',
  'LLGGGL',
  'LGLLGG',
  'LGGLLG',
  'LGGGLL',
  'LGLGLG',
  'LGLGGL',
  'LGGLGL',
]

// Code 128 bar/space widths for values 0..105, then the stop pattern (106).
const C128 = (
  '212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 ' +
  '221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 ' +
  '221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 ' +
  '212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 ' +
  '231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 ' +
  '231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 ' +
  '314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 ' +
  '112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 ' +
  '111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 ' +
  '214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 ' +
  '114131 311141 411131 211412 211214 211232 2331112'
).split(' ')

export type BarcodeKind = 'EAN-13' | 'EAN-8' | 'Code 128'

export interface EncodedBarcode {
  kind: BarcodeKind
  modules: string
}

function eanCheckOk(digits: string): boolean {
  const nums = digits.split('').map(Number)
  const check = nums.pop()!
  // weights 3,1,3,1… from the right (excluding the check digit)
  const sum = nums.reverse().reduce((acc, d, i) => acc + d * (i % 2 === 0 ? 3 : 1), 0)
  return (10 - (sum % 10)) % 10 === check
}

function ean13(code: string): string {
  const parity = EAN13_PARITY[Number(code[0])]!
  let out = '101'
  for (let i = 1; i <= 6; i++) out += (parity[i - 1] === 'L' ? EAN_L : EAN_G)[Number(code[i])]
  out += '01010'
  for (let i = 7; i <= 12; i++) out += EAN_R[Number(code[i])]
  return out + '101'
}

function ean8(code: string): string {
  let out = '101'
  for (let i = 0; i < 4; i++) out += EAN_L[Number(code[i])]
  out += '01010'
  for (let i = 4; i < 8; i++) out += EAN_R[Number(code[i])]
  return out + '101'
}

function widthsToModules(widths: string): string {
  let out = ''
  for (let i = 0; i < widths.length; i++) out += (i % 2 === 0 ? '1' : '0').repeat(Number(widths[i]))
  return out
}

function code128(text: string): string | null {
  const values: number[] = []
  for (const ch of text) {
    const v = ch.charCodeAt(0) - 32
    if (v < 0 || v > 94) return null // outside set B (printable ASCII)
    values.push(v)
  }
  const START_B = 104
  const checksum = values.reduce((acc, v, i) => acc + v * (i + 1), START_B) % 103
  return [START_B, ...values, checksum, 106].map((v) => widthsToModules(C128[v]!)).join('')
}

export function encodeBarcode(raw: string): EncodedBarcode | null {
  const value = raw.trim()
  if (!value) return null
  if (/^\d{13}$/.test(value) && eanCheckOk(value)) return { kind: 'EAN-13', modules: ean13(value) }
  if (/^\d{12}$/.test(value) && eanCheckOk(value)) return { kind: 'EAN-13', modules: ean13('0' + value) } // UPC-A
  if (/^\d{8}$/.test(value) && eanCheckOk(value)) return { kind: 'EAN-8', modules: ean8(value) }
  const modules = code128(value.slice(0, 48))
  return modules ? { kind: 'Code 128', modules } : null
}
