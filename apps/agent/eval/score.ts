import { normalize, type ToolCall } from '../../../packages/agent-core/src/index.ts'

export type Case = { q: string; expect: ToolCall }

export const isCorrect = (expected: ToolCall, got: ToolCall | null) => {
  if (!got || got.tool !== expected.tool) return false
  if (expected.tool === 'list_by_status') return got.tool === 'list_by_status' && got.status === expected.status
  if (expected.tool === 'explain_document') return got.tool === 'explain_document' && got.number === expected.number
  if (expected.tool === 'company_summary') return got.tool === 'company_summary' && normalize(got.company).includes(expected.company)
  return true
}
