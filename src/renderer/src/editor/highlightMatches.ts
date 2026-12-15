import { StateEffect, StateField } from '@codemirror/state'
import { Decoration, EditorView } from '@codemirror/view'
import type { DecorationSet } from '@codemirror/view'

export interface HighlightRange {
  from: number
  to: number
}

export const setSearchHighlights = StateEffect.define<HighlightRange[]>()

export const searchHighlightField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(decorations, transaction) {
    let next = decorations.map(transaction.changes)
    for (const effect of transaction.effects) {
      if (effect.is(setSearchHighlights)) {
        next = effect.value.length
          ? Decoration.set(
              effect.value.map((range) =>
                Decoration.mark({ class: 'cm-find-all-match' }).range(range.from, range.to)
              ),
              true
            )
          : Decoration.none
      }
    }
    return next
  },
  provide: (field) => EditorView.decorations.from(field)
})
