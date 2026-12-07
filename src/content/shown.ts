/**
 * Captured text as the page shows it: exactly the file, with trailing blank lines dropped.
 * Nothing is renamed: the captures were made in a folder whose path names nothing private
 * (see scripts/capture/capture.ps1), and test/captures.test.ts holds every block to its file.
 */
export function shown(text: string): string {
  return text.replace(/\r\n/g, '\n').replace(/\n+$/, '')
}
