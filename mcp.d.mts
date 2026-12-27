import type { Values } from "./zomma.mjs"

export interface Tool {
  name: string
  description?: string
  inputSchema: Values
  outputSchema?: Values
  annotations?: Values
}

export interface MCPClient {
  instructions?: string
  tools(): Promise<Tool[]>
  call<T = Values>(name: string, args?: Values): Promise<T>
}

export type MCPOptions = { portalId?: string; baseURL?: string; signal?: AbortSignal } & (
  { sandbox: true; apiKey?: never } | { sandbox?: false; apiKey?: string }
)

export function mcp(options?: MCPOptions): Promise<MCPClient>
