export const el = (id: string) => document.getElementById(id)!
export function download(name: string, data: string) {
  const a = document.createElement('a'),
    url = URL.createObjectURL(new Blob([data], { type: 'application/json' }))
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
export const safe = (s: string) =>
  s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
export function pickFile(
  id: string,
  run: (s: string) => void | Promise<void>,
  fail: (s: string) => void,
) {
  const field = el(id) as HTMLInputElement
  field.onchange = async () => {
    try {
      const file = field.files?.[0]
      if (file) await run(await file.text())
    } catch (e) {
      fail(e instanceof Error ? e.message : String(e))
    } finally {
      field.value = ''
    }
  }
}
export function masthead(editor = false) {
  el('mast').innerHTML =
    `<div class="brand"><svg viewBox="0 0 64 52" width="57" fill="currentColor" aria-hidden="true"><path d="M0 8h9l8 21 6-12 9 18 9-18 6 12 8-21h9L48 46l-7-14-9 19-9-19-7 14z"/><path d="M32 0l3 8 9 1-7 6 2 8-7-5-7 5 2-8-7-6 9-1z"/></svg>WASTELAND WEST</div>
 <nav><a href="./" class="${editor ? '' : 'on'}">Campaign</a><a href="./editor.html" class="${editor ? 'on' : ''}">GM Kit</a></nav>`
}
