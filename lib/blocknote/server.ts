// Use BlockNote's headless core exporter; no React DOM renderer or jsdom in Workers.
import {
  BlockNoteEditor,
  createExternalHTMLExporter,
  blocksToMarkdown,
  type Block
} from '@blocknote/core'
import { parseHTML } from 'linkedom'

import { blogSchema } from './schema'

function exporter() {
  const { document } = parseHTML('<!doctype html><html><body></body></html>')
  const editor = BlockNoteEditor.create({ schema: blogSchema })
  return { document: document as unknown as Document, editor }
}

export async function blocksToContentHtml(blocks: Block[]): Promise<string> {
  const { document, editor } = exporter()
  return withDocument(document, () =>
    createExternalHTMLExporter(editor.pmSchema, editor).exportBlocks(blocks, {
      document
    })
  )
}

export async function blocksToContentMarkdown(
  blocks: Block[]
): Promise<string> {
  const { document, editor } = exporter()
  return withDocument(document, () =>
    blocksToMarkdown(blocks, editor.pmSchema, editor, { document })
  )
}

// Core block specs also use the ambient document. Exports are synchronous, so
// install it only for this call and restore it before another request can run.
function withDocument<T>(document: Document, fn: () => T): T {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document')
  Object.defineProperty(globalThis, 'document', {
    value: document,
    configurable: true
  })
  try {
    return fn()
  } finally {
    if (previous) Object.defineProperty(globalThis, 'document', previous)
    else Reflect.deleteProperty(globalThis, 'document')
  }
}
