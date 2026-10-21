"use client"

import * as React from "react"
import type { MouseEvent } from "react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = "Batal",
  pending = false,
  error = null,
  returnFocusId,
  onOpenChange,
  onConfirm,
  children,
}: {
  open: boolean
  title: string
  description: React.ReactNode
  confirmLabel: string
  cancelLabel?: string
  pending?: boolean
  error?: string | null
  returnFocusId?: string
  onOpenChange: (open: boolean) => void
  onConfirm: (event: MouseEvent<HTMLButtonElement>) => void
  children?: React.ReactNode
}) {
  const [shown, setShown] = React.useState({
    title,
    description,
    confirmLabel,
    cancelLabel,
    error,
    children,
  })
  if (
    open &&
    (shown.title !== title ||
      shown.description !== description ||
      shown.confirmLabel !== confirmLabel ||
      shown.cancelLabel !== cancelLabel ||
      shown.error !== error ||
      shown.children !== children)
  ) {
    setShown({ title, description, confirmLabel, cancelLabel, error, children })
  }
  const visible = open ? { title, description, confirmLabel, cancelLabel, error, children } : shown

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent
        onCloseAutoFocus={(event) => {
          if (!returnFocusId) return
          event.preventDefault()
          document.getElementById(returnFocusId)?.focus()
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>{visible.title}</AlertDialogTitle>
          <AlertDialogDescription>{visible.description}</AlertDialogDescription>
        </AlertDialogHeader>
        {visible.error ? (
          <Alert variant="destructive">
            <AlertDescription>{visible.error}</AlertDescription>
          </Alert>
        ) : null}
        {visible.children}
        <AlertDialogFooter className="border-t-0">
          <AlertDialogCancel disabled={pending}>{visible.cancelLabel}</AlertDialogCancel>
          <Button
            variant="destructive"
            disabled={pending}
            onClick={(event) => {
              event.preventDefault()
              onConfirm(event)
            }}
          >
            {pending ? <Spinner data-icon="inline-start" /> : null}
            {visible.confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
