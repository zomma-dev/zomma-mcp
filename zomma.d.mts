export type Values = Record<string, unknown>
export type Field = {
  name: string
  type: "string" | "integer" | "number" | "boolean" | "array" | "object"
  description: string
  required?: boolean
}
export type Definition = {
  name: string
  version: number
  effect: "read" | "write"
  description: string
  inputs: Field[]
  outputs: Field[]
}
export type Action = Definition & { path: string; tool: string; available: boolean }
export type State =
  | "queued"
  | "starting"
  | "running"
  | "ready"
  | "succeeded"
  | "needs_input"
  | "needs_login"
  | "needs_review"
  | "blocked"
  | "failed"
  | "cancelled"
  | "removed"
  | "uncertain"
export type Receipt<T = Values> = {
  sandbox?: boolean
  id: string
  state: State
  status_url: string
  portal_id: string
  job_url?: string
  job_id?: string | null
  message?: string
  question?: string
  evidence?: string
  result?: T
}
export type Discovery = Receipt | { state: "failed" | "uncertain"; message?: string; id?: undefined }
export type Connection = {
  id: string
  name: string
  url?: string | null
  device_id?: string | null
  app_name?: string | null
  web_url: string
  login_setup_url?: string | null
  mcp_url: string
  openapi_url: string
  specialist_id: string
}
export type Connected = Connection & { map: Discovery; eval: Discovery }
export type Operation = { requestId?: string }
export type Job = Operation & { fileIds?: string[] }
export type Task = string | { id: string }
export type Target = ({ url: string } | { app_name: string; device_id: string }) & {
  context?: string
  name?: string
  specialist_id?: string
  template?: Definition[]
}
export interface Portal {
  id: string
  mcpURL: string
  openapiURL: string
  info(): Promise<Connected & { actions: Action[]; tasks: Receipt[] }>
  schema(): Promise<Values>
  actions(options?: { versions?: boolean }): Promise<Action[]>
  template(): Promise<{ template: Definition[] }>
  map(options?: Operation & { template?: Definition[] }): Promise<{ map: Discovery; eval: Discovery }>
  addAction(instruction: string, options?: Operation): Promise<Receipt>
  ask(instruction: string, options?: Job): Promise<Receipt>
  run<T = Values>(name: string, version: number, input?: Values, options?: Job): Promise<Receipt<T>>
  inCase(key: string): Portal
  reset(options?: Operation): Promise<Values>
  task<T = Values>(receipt: Task, options?: { signal?: AbortSignal }): Promise<Receipt<T>>
  wait<T = Values>(
    receipt: Receipt<T> | Task,
    options?: { signal?: AbortSignal; intervalMs?: number },
  ): Promise<Receipt<T>>
  wait(receipt: Discovery, options?: { signal?: AbortSignal; intervalMs?: number }): Promise<Discovery>
  answer(receipt: Task, answer: string, options?: Operation): Promise<Values>
  cancel(receipt: Task, options?: Operation): Promise<{ id: string; cancellation_requested: boolean }>
  files(receipt: Task): Promise<{ id: string; filename: string; download_url: string }[]>
  download(receipt: Task, fileId: string): Promise<Response>
  changeEvaluation(instruction?: string, options?: Job & { taskIds?: string[] }): Promise<Receipt>
  scheduleCheck(datasetId: string, every: string, options?: Operation): Promise<Values>
}
export interface Evaluations {
  list(): Promise<{ datasets: (Values & { dataset_id: string })[] }>
  cases(
    datasetId: string,
    options?: { offset?: number; limit?: number },
  ): Promise<{
    cases: (Values & { case_id: string })[]
    dataset_revision: number
    next_offset: number | null
  }>
  everFailed(datasetId: string): Promise<Values>
  run(
    datasetId: string,
    options?: Operation & {
      caseIds?: string[]
      sample?: number
      regressionRevision?: number
      procedureVersion?: number
    },
  ): Promise<{ run_id: string }>
  results(runId: string): Promise<Values>
}
export type Workspace = Values & {
  org: { id: string; name: string }
  user: { id: string; roles: string[] }
  apiKeyId: string
  apiCredits: { grantedUsd: number; remainingUsd: number; exhausted: boolean } | null
}
export interface Client {
  workspace(): Promise<Workspace>
  portal(id: string): Portal
  schema(): Promise<Values>
  portals(): Promise<Connection[]>
  computers(): Promise<Values[]>
  connect(target: Target, options?: Operation): Promise<Connected>
  upload(file: Blob, filename?: string): Promise<string>
  evaluations(specialistId: string): Evaluations
}
export const SANDBOX_URL: string
export function sandbox(baseURL?: string): Client
export function zomma(config?: { baseURL?: string; apiKey?: string }): Client
export class ZommaError extends Error {
  status?: number
  requestId?: string
  detail?: unknown
  retryAfter?: number
}
