import { androidApp } from './nativeApp'

/** Returns the message to show, or an empty string when the browser reports the download. */
export function saveFile(name: string, type: string, text: string) {
  const app = androidApp()
  if (app) {
    return app.saveFile(name, text)
      ? `다운로드 폴더에 ${name} 파일을 저장했습니다.`
      : '파일을 저장하지 못했습니다.'
  }
  const url = URL.createObjectURL(new Blob([text], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  return ''
}
