import { app, BrowserWindow, ipcMain } from 'electron'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { Worker } from 'node:worker_threads'
import type { SearchInFilesOptions } from '@shared/types'

interface SearchJob {
  worker: Worker
  finished: boolean
  window: BrowserWindow
}

const jobs = new Map<string, SearchJob>()

function sendToWindow(win: BrowserWindow, payload: unknown): void {
  if (!win.isDestroyed()) win.webContents.send('search:event', payload)
}

function finishJob(jobId: string, payload: { error?: string }): void {
  const job = jobs.get(jobId)
  if (!job || job.finished) return
  job.finished = true
  sendToWindow(job.window, {
    type: 'done',
    jobId,
    filesScanned: 0,
    totalMatches: 0,
    truncated: false,
    cancelled: false,
    ...payload
  })
  jobs.delete(jobId)
  void job.worker.terminate()
}

export function registerSearchIpc(): void {
  ipcMain.handle('search:inFilesStart', (event, rawOptions: SearchInFilesOptions): string => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win) throw new Error('无法定位窗口')

    const options: SearchInFilesOptions = {
      query: typeof rawOptions?.query === 'string' ? rawOptions.query : '',
      directory: typeof rawOptions?.directory === 'string' ? rawOptions.directory : '',
      mask: typeof rawOptions?.mask === 'string' ? rawOptions.mask : '*.*',
      subdirectories: rawOptions?.subdirectories !== false,
      caseSensitive: !!rawOptions?.caseSensitive,
      wholeWord: !!rawOptions?.wholeWord,
      regex: !!rawOptions?.regex,
      maxResults: Number.isFinite(rawOptions?.maxResults) ? rawOptions.maxResults : 10000,
      maxFileSizeMB: Number.isFinite(rawOptions?.maxFileSizeMB) ? rawOptions.maxFileSizeMB : 20,
      excludeDirs: Array.isArray(rawOptions?.excludeDirs) ? rawOptions.excludeDirs : []
    }

    const jobId = randomUUID()
    const workerPath = app.isPackaged
      ? join(process.resourcesPath, 'app.asar.unpacked', 'out', 'main', 'search-worker.js')
      : join(__dirname, 'search-worker.js')
    const worker = new Worker(workerPath, { workerData: { jobId, options } })

    const job: SearchJob = { worker, finished: false, window: win }
    jobs.set(jobId, job)

    worker.on('message', (message: { type?: string }) => {
      if (job.finished) return
      if (message?.type === 'done') {
        job.finished = true
        jobs.delete(jobId)
        sendToWindow(win, message)
        void worker.terminate()
        return
      }
      sendToWindow(win, message)
    })

    worker.on('error', (error) => {
      finishJob(jobId, { error: error.message })
    })

    worker.on('exit', (code) => {
      if (code !== 0) finishJob(jobId, { error: `搜索进程异常退出（${code}）` })
      else jobs.delete(jobId)
    })

    return jobId
  })

  ipcMain.handle('search:inFilesCancel', (_event, jobId: unknown) => {
    if (typeof jobId !== 'string') return
    const job = jobs.get(jobId)
    if (job) job.worker.postMessage({ type: 'cancel' })
  })
}

export function disposeSearchJobs(): void {
  for (const [jobId, job] of jobs) {
    void job.worker.terminate()
    jobs.delete(jobId)
  }
}
