import { useId, useLayoutEffect, useRef, useState } from 'react'
import { BACKUP_BYTES, parseBackup, type WorkspaceBackup } from '../backup'
import { db } from '../storage'
import { localDate } from '../tasks'
import { useWrite } from '../hooks'
import { cycleDialogFocus } from './TaskForms'

export function BackupDialog({
  onClose,
  onRestore,
}: {
  onClose: () => void
  onRestore: () => void
}) {
  const element = useRef<HTMLDialogElement>(null)
  const [backup, setBackup] = useState<WorkspaceBackup | null>(null)
  const { pending, error, setError, write } = useWrite()
  const id = useId()

  useLayoutEffect(() => {
    const dialog = element.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])

  function exportData() {
    void write(async () => {
      const data = await db.exportWorkspace()
      const download = document.createElement('a')
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(data)], { type: 'application/json' }),
      )
      download.href = url
      download.download = `plotmark-${localDate()}.json`
      download.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
    }, 'Couldn’t export the workspace. Check browser storage and try again.')
  }

  function readFile(file: File) {
    setBackup(null)
    void write(async () => {
      if (file.size > BACKUP_BYTES) {
        setError('Choose a Plotmark backup under 64 MB.')
        return
      }
      try {
        const text = new TextDecoder('utf-8', { fatal: true }).decode(
          await file.arrayBuffer(),
        )
        setBackup(parseBackup(JSON.parse(text)))
      } catch {
        setError(
          'This file is invalid or uses an unsupported Plotmark backup format.',
        )
      }
    }, 'Couldn’t read the backup file.')
  }

  return (
    <dialog
      className="task-dialog backup-dialog"
      ref={element}
      aria-labelledby={id}
      onKeyDown={cycleDialogFocus}
      onCancel={(event) => {
        event.preventDefault()
        if (!pending) onClose()
      }}
    >
      <h2 id={id}>Workspace data</h2>
      <p>
        Export tasks and garden history as a private file. You can use it to
        move to another browser or restore this workspace.
      </p>
      <button
        type="button"
        className="button secondary"
        disabled={pending}
        onClick={exportData}
      >
        Export backup
      </button>
      <label className="backup-file">
        Backup file
        <input
          type="file"
          accept=".json,application/json"
          disabled={pending}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0]
            event.currentTarget.value = ''
            if (file) readFile(file)
          }}
        />
      </label>
      {backup && (
        <p role="status">
          This backup contains {backup.tasks.length.toLocaleString()}{' '}
          {backup.tasks.length === 1 ? 'task' : 'tasks'} and{' '}
          {backup.growth.length.toLocaleString()} growth{' '}
          {backup.growth.length === 1 ? 'step' : 'steps'}. Restoring replaces
          all tasks and garden history in this browser. Export your current
          workspace first to keep a copy.
        </p>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="dialog-actions">
        <button
          type="button"
          className="button secondary"
          disabled={pending}
          onClick={onClose}
        >
          Close
        </button>
        {backup && (
          <button
            type="button"
            className="button danger"
            disabled={pending}
            onClick={() => {
              void write(async () => {
                await db.restoreWorkspace(backup)
                element.current?.close()
                onRestore()
              }, 'Couldn’t restore the backup. Your current workspace is still saved.')
            }}
          >
            Replace workspace
          </button>
        )}
      </div>
    </dialog>
  )
}
