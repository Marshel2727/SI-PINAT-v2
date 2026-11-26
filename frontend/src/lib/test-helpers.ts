/**
 * Memilih indeks soal berikutnya yang belum terjawab setelah `fromIdx`.
 * Jika seluruh soal setelah `fromIdx` sudah terisi, melompat ke soal belum terjawab paling atas (indeks 0..fromIdx-1).
 * Mengembalikan -1 jika semua soal sudah terjawab.
 */
export function pickNextUnansweredQuestionIndex(
  items: ReadonlyArray<{ selectedDisplayIndex: number | null }>,
  fromIdx: number
): number {
  for (let i = fromIdx + 1; i < items.length; i++) {
    if (items[i].selectedDisplayIndex === null) return i;
  }
  for (let i = 0; i < fromIdx; i++) {
    if (items[i].selectedDisplayIndex === null) return i;
  }
  return -1;
}
