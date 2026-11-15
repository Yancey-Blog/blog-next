import { createOpenAI } from '@ai-sdk/openai'
import {
  aiDocumentFormats,
  injectDocumentStateMessages,
  toolDefinitionsToToolSet
} from '@blocknote/xl-ai/server'
import { convertToModelMessages, streamText } from 'ai'

import { requireAuth } from '@/lib/auth/session'
import { SettingsService } from '@/lib/services/settings.service'

// A whole-post polish streams edits for every block, well past 30s on long posts.
export const maxDuration = 300

const openai = createOpenAI({ apiKey: process.env.OPENAI_PRIVATE_KEY })

export async function POST(req: Request) {
  try {
    await requireAuth()
  } catch {
    return new Response('Unauthorized', { status: 401 })
  }

  const { messages, toolDefinitions } = (await req.json()) as {
    messages: Parameters<typeof injectDocumentStateMessages>[0]
    toolDefinitions: Parameters<typeof toolDefinitionsToToolSet>[0]
  }

  const result = streamText({
    model: openai(await SettingsService.getAIModel()),
    system: aiDocumentFormats.html.systemPrompt,
    messages: await convertToModelMessages(
      injectDocumentStateMessages(messages)
    ),
    tools: toolDefinitionsToToolSet(toolDefinitions),
    toolChoice: 'required'
  })

  return result.toUIMessageStreamResponse()
}
